// What stands at the wonders of the maps and can be put to use: levers and bells, a gate that falls, a ladle that pours. A base leaves out
// whatever moves. Each moving part is a piece of its own, `lever:arm` beside `lever`, built around the spot where it hangs, at rest.
import { type Model, thing } from '../../scene/cast'
import { blend, bone, brass, chance, cloth, dark, ember, gem, glass, gold, iron, lamp, leaf, leather, matt, metal, type Paint, paper, plain, type Point2, rock, scale, slime, type Smith, steel, stones, thatch, type Vec, WOOD, wood } from '../stuff'
import { AHEAD, curve, hose, SIDE, stick, thorn, WONDER_BEASTS, wrap } from './wonderThingsB'

const { PI, sin, cos, hypot, atan2 } = Math
const timber = wood(0x76583a), worn = wood(0x8f724f), dusk = wood(0x59412c), pale = rock(0xa1988a), red = plain(0x7f3f34), moss = leaf(0x444d33, 0x5e6845), hemp = matt(0x9b8259)
/** Iron without the blue of the armoury: at night the sky alone turns that into navy. */
const pig = iron(0x5f574c)
const masonry = (size: number, c = 0x8d8577) => stones(c, size)

/** Wood whose grain runs along a timber that lies: ahead, or across as one sees it from ahead. */
const lying = (look: Paint): Paint => look.kind === WOOD ? { ...look, gloss: .64 } : look
/** A squared beam from one spot to another. */
const beam = (f: Smith, look: Paint, [x, y, z]: Vec, [u, v, w]: Vec, wide: number, high = wide, edge = .16) => { const dx = u - x, dy = v - y, dz = w - z, flat = hypot(dx, dz), own = Math.abs(dx) > Math.abs(dy) ? lying(look) : look; return f.at([(x + u) / 2, (y + v) / 2, (z + w) / 2], [flat > 1e-4 ? atan2(dz, dx) : 0, atan2(dy, flat), 0], () => f.block(own, [0, 0, 0], [hypot(flat, dy), high, wide], { edge })) }
/** A timber that lies across, with the grain on its top where one looks down on it. */
const across = (f: Smith, look: Paint, [x, y, z]: Vec, [w, h, d]: Vec, edge = .14) => { f.block(lying(look), [x, y, z], [w, h, d], { edge }); return f.fine(() => f.block(look, [x, y + h / 2, z], [w * (1 - edge * .4), .008, d - .03], { edge: 0 })) }
/** Links that hang in each other. */
const links = (f: Smith, look: Paint, [x, y, z]: Vec, [u, v, w]: Vec, r: number) => { const long = hypot(u - x, v - y, w - z), n = Math.max(1, Math.round(long / (r * 1.5))); if (f.far) return stick(f, look, [[x, y, z], [u, v, w]], r * .5, 5); const yaw = atan2(w - z, u - x), pitch = atan2(v - y, hypot(u - x, w - z)); for (let k = 0; k < n; k++) { const t = (k + .5) / n; f.at([x + (u - x) * t, y + (v - y) * t, z + (w - z) * t], [yaw, pitch, k % 2 ? PI / 2 : 0], () => f.hoop(look, [0, 0, 0], r, r * .27, { round: 6 })) } return f }
/** An iron band around something round. */
const band = (f: Smith, look: Paint, spot: Vec, r: number, high: number, { round = 14, turn = [0, 0, 0], out = .012, wide = 1 }: { round?: number; turn?: Vec; out?: number; wide?: number } = {}) => f.turned(look, spot, [[r * .97, -high / 2], [r + out, -high / 2], [r + out, high / 2], [r * .97, high / 2]], { round, turn, wide })
/** Moss that has crept over an edge, with no round outline to it. */
const mossy = (f: Smith, spot: Vec, size: Vec, seed = 1) => f.rock(moss, spot, size, seed, { rough: .3, fine: 0 })
/** Flat heads of nails, a few triangles each. */
const nails = (f: Smith, look: Paint, spots: readonly Vec[], r: number, turn: Vec = [0, 0, 0]) => f.fine(() => { for (const at of spots) f.block(look, at, [r * 2, r * 2, r * 2], { edge: 0, turn: [turn[0], turn[1], turn[2] + PI / 4] }) })

// ---- the bell ------------------------------------------------------------------------------------------------------------------------------
const bell = thing('bell', f => {
  f.mark('bell', [0, 2.05, 0]); f.block(masonry(.3), [0, .05, 0], [.98, .18, 1.74], { edge: .18 }); f.block(pale, [0, .18, 0], [.76, .1, 1.5], { edge: .25 })
  f.both(() => {
    for (const s of [-1, 1]) { beam(f, timber, [s * .33, .2, .68], [s * .07, 2.2, .68], .13, .14); f.block(pig, [s * .325, .28, .68], [.19, .11, .17], { edge: .2, lean: [-s * .014, 0] }) }
    beam(f, dusk, [-.33, .9, .68], [.33, .9, .68], .09, .11); f.block(pig, [0, 2.05, .68], [.2, .17, .17], { edge: .2 }); nails(f, steel, [[-.2, .9, .73], [.2, .9, .73], [-.06, 2.05, .77], [.06, 2.05, .77]], .018)
    // No roof: one looks down on this kingdom, and the bell is what has to be seen. Only the posts have been given caps.
    f.block(pig, [0, 2.32, .84], [.24, .05, .24], { edge: .3 }); f.at([0, 2.34, .84], () => f.gem(brass, [0, 0, 0], .075, .2, { sides: 4, foot: 0, tip: .8 })); f.bent(dusk, [[0, 1.72, .64], [0, 2.0, .5], [0, 2.18, .3]], [.04, .05, .04], { round: 6 })
  })
  across(f, timber, [0, 2.25, 0], [.13, .12, 1.86], .15)
  f.fine(() => { for (const [x, z] of [[-.4, .3], [.36, -.5], [.42, .62]]) mossy(f, [x, .15, z], [.12, .03, .14]) })
})
/** Hung on its yoke, with a lip that has been struck for a hundred years. */
const swinging = thing('bell:bell', f => {
  const bronze = metal(0x7c6340, 0xa88a5a), rim = metal(0xb79458), inside = metal(0x46382a)
  f.rod(dark, [0, 0, -.66], .032, .032, 1.32, { round: 7, turn: SIDE }); f.at([0, 0, 0], [PI / 2, 0, 0], () => f.plate(timber, [0, 0, 0], [[-.52, -.05], [-.5, .045], [-.24, .07], [0, .1], [.24, .07], [.5, .045], [.52, -.05], [.26, -.1], [-.26, -.1]], .15, { edge: .15 }))
  f.both(() => { f.block(dark, [0, -.01, .2], [.17, .23, .05], { edge: .2 }); f.block(dark, [0, 0, .46], [.17, .13, .045], { edge: .2 }) }); f.hoop(bronze, [0, -.17, 0], .09, .03, { round: 9, turn: [0, PI / 2, 0] })
  // Up the inside, over the lip, and down... the other way round: from the dome within to the crown.
  f.turned(inside, [0, 0, 0], [[0, -.3], [.24, -.36], [.31, -.75], [.43, -1.02]], { round: 12 }); f.turned(bronze, [0, 0, 0], [[.43, -1.02], [.475, -1.01], [.47, -.95], [.405, -.83], [.35, -.68], [.32, -.5], [.3, -.36], [.25, -.24], [.13, -.185], [0, -.18]], { round: 18 })
  f.keep(() => { band(f, rim, [0, -.965, 0], .462, .05, { round: 18 }) }); f.middle(() => band(f, rim, [0, -.41, 0], .305, .035, { round: 16 })); f.fine(() => band(f, rim, [0, -.76, 0], .372, .025, { round: 16 }))
  f.fine(() => f.around(8, .345, ([x, , z], yaw) => f.at([x, -.57, z], [yaw, 0, 0], () => f.gem(rim, [-.01, -.05, 0], .036, .1, { sides: 4, foot: .5, tip: .5, wide: .7 }))))
  f.rod(pig, [0, -1.0, 0], .02, .016, .7, { round: 6 }); f.ball(pig, [0, -1.03, 0], [.075, .08, .075], { round: 9 })
})

// ---- the lever -----------------------------------------------------------------------------------------------------------------------------
const lever = thing('lever', f => {
  f.mark('arm', [0, .5, 0]); f.block(masonry(.24), [0, .08, 0], [.84, .2, .9], { edge: .16 }); f.block(pale, [0, .2, 0], [.72, .07, .78], { edge: .3 })
  f.both(() => {
    f.plate(timber, [0, 0, .2], [[-.33, .22], [-.33, .4], [-.17, .6], [.17, .6], [.33, .4], [.33, .22]], .13, { edge: .14 }); f.bent(pig, [[-.345, .24, .2], [-.345, .41, .2], [-.18, .615, .2], [.18, .615, .2], [.345, .41, .2], [.345, .24, .2]], .075, { round: 4, flat: .2 })
    // Teeth all along the arc, for the catch to fall into.
    f.keep(() => f.hoop(dark, [0, .5, .1], .3, .025, { round: 18, turn: SIDE, from: .57, to: .93 })); f.fine(() => { for (let k = 0; k < 9; k++) { const a = PI * (.17 + k * .0825); f.block(dark, [cos(a) * .34, .5 + sin(a) * .34, .1], [.04, .035, .035], { edge: 0, turn: [0, a, 0] }) } })
    f.rod(pig, [0, .5, .1], .075, .075, .2, { round: 9, turn: SIDE }); f.ball(brass, [0, .5, .3], [.045, .045, .03], { round: 7 }); nails(f, steel, [[-.24, .3, .27], [.24, .3, .27]], .02)
  })
  f.middle(() => { f.block(dusk, [0, .26, 0], [.6, .1, .3], { edge: .1 }); mossy(f, [-.36, .17, .36], [.12, .035, .1]) })
})
const arm = thing('lever:arm', f => {
  f.block(pig, [0, .04, 0], [.13, .3, .1], { edge: .2 }); f.turned(worn, [0, .14, 0], [[.052, 0], [.058, .1], [.045, .9], [.045, 1.06]], { round: 9 }); for (const y of [.2, .62]) band(f, dark, [0, y, 0], y < .5 ? .058 : .051, .06, { round: 9 })
  f.keep(() => { f.rod(worn, [0, 1.2, -.24], .034, .034, .48, { round: 8, turn: SIDE }); f.both(() => f.ball(brass, [0, 1.2, .25], [.05, .05, .045], { round: 8 })); f.ball(steel, [0, 1.27, 0], [.085, .085, .085], { round: 10 }) })
  f.middle(() => f.turned(plain(0x5e3f2c), [0, .82, 0], [[.05, 0], [.058, .02], [.054, .1], [.059, .13], [.054, .2], [.05, .24]], { round: 9 }))
  // A rag of red, so that nobody can say he has not seen it.
  f.keep(() => { f.hoop(red, [0, 1.1, 0], .052, .026, { round: 9, tall: 1.4 }); f.blade(red, [-.03, 1.1, .02], [-.2, .9, .16], .075, .6); f.blade(red, [-.03, 1.09, -.02], [-.26, .98, -.1], .065, .6) })
}, { coarse: 1 })

// ---- the windlass --------------------------------------------------------------------------------------------------------------------------
const windlass = thing('windlass', f => {
  f.mark('drum', [0, .75, 0])
  f.both(() => {
    beam(f, dusk, [-.48, .06, .43], [.48, .06, .43], .15, .12); for (const s of [-1, 1]) { beam(f, timber, [s * .38, .1, .43], [s * .05, .84, .43], .11, .12); f.block(pig, [s * .37, .15, .43], [.15, .1, .14], { edge: .2, lean: [-s * .03, 0] }); f.middle(() => f.rod(pig, [s * .45, -.02, .43], .025, .032, .19, { round: 6 })) }
    beam(f, dusk, [-.2, .44, .43], [.2, .44, .43], .08, .08); f.block(pig, [0, .79, .43], [.22, .2, .14], { edge: .22 }); f.hoop(brass, [0, .75, .5], .062, .02, { round: 10, turn: SIDE }); nails(f, steel, [[-.075, .85, .5], [.075, .85, .5]], .016)
  })
  for (const x of [-.36, .36]) across(f, dusk, [x, .11, 0], [.1, .1, .86], .16)
  // The pawl, and what is left of the rope.
  f.middle(() => { f.bent(pig, [[-.3, .3, .48], [-.27, .46, .55], [-.13, .61, .56]], [.028, .03, .018], { round: 6 }); for (let k = 0; k < 3; k++) f.hoop(hemp, [.05, .06 + k * .045, .02], .17 - k * .02, .026, { round: 11 }) })
})
const drum = thing('windlass:drum', f => {
  const turns = [6, 3, 1][f.far], coil: Point2[] = [[0, -.31]]; for (let k = 0; k < turns; k++) { const y = -.31 + .62 * k / turns, d = .62 / turns; coil.push([.188, y], [.21, y + d * .28], [.21, y + d * .72]) } coil.push([.188, .31], [0, .31])
  f.turned(hemp, [0, 0, 0], coil, { round: 12, turn: SIDE, crease: 9 }); f.rod(pig, [0, 0, -.6], .045, .045, 1.17, { round: 8, turn: SIDE })
  f.both(() => { f.rod(timber, [0, 0, .31], .33, .33, .05, { round: 13, turn: SIDE }); f.middle(() => band(f, pig, [0, 0, .335], .328, .056, { round: 13, turn: SIDE })) })
  // Four spokes to lean on, on one side; the toothed wheel on the other.
  f.keep(() => { for (let k = 0; k < 4; k++) f.at([0, 0, -.62], [0, k * PI / 2 + .3, 0], () => { f.pipe(worn, [.05, 0, 0], .03, .026, .36, 6); f.ball(red, [.4, 0, 0], [.055, .04, .04], { round: 6 }) }) }); f.rod(pig, [0, 0, -.67], .09, .09, .1, { round: 9, turn: SIDE })
  f.rod(dark, [0, 0, .53], .14, .14, .05, { round: 12, turn: SIDE }); f.fine(() => { for (let k = 0; k < 10; k++) f.at([0, 0, .555], [0, k * PI / 5, 0], () => f.block(dark, [.155, 0, 0], [.055, .035, .045], { edge: 0, taper: [.4, 1] })) })
}, { coarse: 1 })

// ---- the gate of a thousand pounds ---------------------------------------------------------------------------------------------------------
const portcullis = thing('portcullis', f => {
  f.mark('gate', [0, 0, 0])
  f.both(side => {
    f.block(masonry(.34, 0x857d70), [0, .19, 1.82], [1.06, .44, .84], { edge: .12, taper: [.93, .95] }); f.block(masonry(.32), [0, 1.52, 1.83], [.84, 2.3, .72], { edge: .05, taper: [.94, .96] }); f.block(pale, [0, 2.7, 1.83], [.98, .12, .84], { edge: .3 })
    for (const s of [-1, 1]) { f.block(masonry(.24), [s * .34, 2.89, 2.1], [.24, .3, .24], { edge: 0 }); f.block(masonry(.24), [s * .34, 2.89, 1.56], [.24, .3, .24], { edge: 0 }) }
    // Rails of iron for it to run in, and the wheels its chain goes over.
    for (const s of [-1, 1]) f.block(pig, [s * .15, 1.35, 1.455], [.07, 2.6, .06], { edge: 0 }); f.keep(() => { f.rod(dark, [-.06, 3.02, 1.9], .17, .17, .12, { round: 12, turn: AHEAD }); f.block(pig, [0, 2.9, 1.9], [.2, .3, .08], { edge: .2 }) })
    f.middle(() => { for (const s of [-1, 1]) f.at([s * .42, 1.5, 1.83], () => { f.block(pig, [s * .03, 0, 0], [.07, .1, .1], { edge: .2 }); f.bent(dusk, [[s * .05, .02, 0], [s * .16, .3, 0]], .03, { round: 6 }); f.turned(pig, [s * .16, .28, 0], [[.03, 0], [.065, .1], [.05, .11], [0, .08]], { round: 8 }) }) }); for (const s of [-1, 1]) f.mark(`flame${side * 2 + (s > 0 ? 1 : 2)}`, [s * .59, 1.92, 1.83])
    f.fine(() => { mossy(f, [.42, .4, 1.6], [.08, .05, .13]); mossy(f, [.3, 2.76, 1.86], [.16, .03, .1]) })
  })
  for (const s of [-1, 1]) { across(f, timber, [s * .24, 2.42, 0], [.2, .26, 3.1], .1); f.middle(() => { for (const z of [-1.18, -.4, .4, 1.18]) f.block(pig, [s * .24, 2.42, z], [.225, .285, .09], { edge: .15 }) }) }
  // Two more wheels in the middle, before and behind the slot, for the gate goes up between them.
  for (const s of [-1, 1]) { for (const z of [-.5, .5]) beam(f, timber, [s * .25, 2.55, z], [s * .25, 3, z * .14], .1, .09); f.keep(() => { f.rod(dark, [s * .25 - .05, 3, 0], .16, .16, .1, { round: 12, turn: AHEAD }); f.rod(steel, [s * .25 - .09, 3, 0], .035, .035, .18, { round: 6, turn: AHEAD }) }) }
  // The arms of the house, where everybody who goes in has to look at them.
  f.at([.36, 2.4, 0], [PI / 2, 0, 0], () => { const shield: Point2[] = [[-.26, .3], [0, .34], [.26, .3], [.25, -.02], [.14, -.24], [0, -.36], [-.14, -.24], [-.25, -.02]]; f.plate(brass, [0, 0, 0], shield, .05, { edge: .2 }); f.plate(red, [0, 0, -.02], shield.map(([x, y]): Point2 => [x * .84, y * .85]), .05, { edge: .2 }); f.keep(() => { f.plate(brass, [0, -.01, -.045], [[-.13, -.11], [-.13, .13], [-.075, .06], [0, .15], [.075, .06], [.13, .13], [.13, -.11]], .03, { edge: .2 }) }) })
})
const gate = thing('portcullis:gate', f => {
  for (let k = 0; k < 7; k++) { const z = (k - 3) * .43; f.block(timber, [0, 1.24, z], [.11, 1.92, .13], { edge: .14 }); f.keep(() => f.at([0, .3, z], [0, 0, PI], () => f.gem(pig, [0, 0, 0], .085, .3, { sides: 4, foot: 0, tip: .85 }))) }
  for (const y of [.46, .98, 1.5, 2.02]) f.block(lying(dusk), [0, y, 0], [.15, .13, 2.94], { edge: .14 }); f.middle(() => { for (const y of [.46, 2.02]) for (const s of [-1, 1]) f.block(pig, [s * .078, y, 0], [.02, .075, 2.9], { edge: 0 }) })
  f.fine(() => { for (const y of [.98, 1.5]) for (let k = 0; k < 7; k++) f.block(steel, [0, y, (k - 3) * .43], [.2, .05, .05], { edge: 0, turn: [0, 0, PI / 4] }) })
  f.block(pig, [0, 2.17, 0], [.13, .12, .5], { edge: .2 }); f.middle(() => f.keep(() => f.hoop(pig, [0, 2.28, 0], .075, .028, { round: 10, turn: SIDE })))
})

// ---- the sluice ----------------------------------------------------------------------------------------------------------------------------
const sluice = thing('sluice', f => {
  f.mark('gate', [-.13, .1, 0]); f.block(masonry(.3, 0x7f786c), [.06, .02, 0], [1.0, .16, 1.7], { edge: .2 })
  f.both(() => {
    f.block(masonry(.3, 0x7f786c), [0, .16, 1.03], [1.02, .36, .74], { edge: .14, taper: [.92, .94] }); f.block(masonry(.27), [0, .74, 1.04], [.86, .84, .6], { edge: .08, taper: [.95, .95] }); f.block(pale, [0, 1.2, 1.04], [.94, .11, .68], { edge: .3 })
    // Posts with a groove, and what they carry.
    f.block(dusk, [-.13, .95, .77], [.3, 1.78, .1], { edge: .12 }); for (const x of [-.3, .04]) f.block(timber, [x, .98, .72], [.1, 1.8, .13], { edge: .14 }); f.block(pig, [-.13, 1.24, .74], [.48, .07, .2], { edge: .15 }); beam(f, timber, [-.13, 1.28, 1.2], [-.13, 1.72, .8], .1, .1)
    f.fine(() => { mossy(f, [.4, .32, .9], [.12, .05, .16]); mossy(f, [-.2, 1.26, 1.2], [.17, .03, .13]) })
  })
  // How high it stands, painted on the pier in white and red.
  f.keep(() => { f.block(plain(0xc9c0ac), [.434, .73, 1.04], [.025, .74, .13], { edge: 0 }); for (let k = 0; k < 4; k++) f.block(red, [.44, .47 + k * .18, 1.04], [.03, .085, .13], { edge: 0 }) })
  for (const x of [-.31, .05]) across(f, timber, [x, 1.76, 0], [.11, .17, 1.86]); f.middle(() => { f.both(() => f.block(pig, [-.13, 1.76, .72], [.5, .2, .07], { edge: .15 })) })
  // The wheel that lifts it: whoever turns it stands ahead.
  f.keep(() => { f.rod(dark, [-.2, 1.94, 0], .045, .045, .5, { round: 8, turn: AHEAD }); f.hoop(pig, [.3, 1.94, 0], .25, .026, { round: 16, turn: AHEAD }); for (let k = 0; k < 3; k++) f.at([.3, 1.94, 0], [0, 0, k * PI / 3], () => f.block(pig, [0, 0, 0], [.03, .5, .04], { edge: 0 })); f.rod(worn, [.3, 2.1, .17], .026, .026, .14, { round: 6, turn: AHEAD }) }); f.both(() => f.block(dusk, [-.13, 1.9, .16], [.32, .2, .08], { edge: .15 })); f.rod(pig, [-.13, 1.94, -.11], .09, .09, .22, { round: 10, turn: SIDE })
})
const paddle = thing('sluice:gate', f => {
  for (let k = 0; k < 5; k++) f.block(k % 2 ? dusk : timber, [0, .5 + (k % 3) * .008, (k - 2) * .272], [.085, 1.02, .262], { edge: .12 }); for (const y of [.24, .78]) { f.block(pig, [.035, y, 0], [.06, .085, 1.36], { edge: .2 }); nails(f, steel, [-.5, -.25, .02, .29, .55].map((z): Vec => [.068, y, z]), .017, [0, 0, 0]) }
  // The rack stands high above it, so that one can see from afar whether it is open.
  f.keep(() => f.block(pig, [0, 1.42, 0], [.06, .98, .11], { edge: .1 })); f.fine(() => { for (let k = 0; k < 9; k++) f.block(steel, [.035, 1.05 + k * .098, 0], [.04, .04, .1], { edge: 0 }) }); f.block(pig, [.03, .92, 0], [.09, .16, .3], { edge: .2 })
})

// ---- the ladle -----------------------------------------------------------------------------------------------------------------------------
const ladle = thing('ladle', f => {
  f.mark('pot', [1.1, 1.75, 0]); f.turned(masonry(.26), [-.28, -.02, 0], [[.62, 0], [.6, .2], [.5, .24]], { round: 14 }); f.turned(pale, [-.28, .2, 0], [[.52, 0], [.5, .07], [0, .08]], { round: 14 })
  f.block(timber, [-.28, 1.48, 0], [.23, 2.52, .23], { edge: .14 }); for (const y of [.42, 1.36, 2.42]) f.block(pig, [-.28, y, 0], [.27, .1, .27], { edge: .15 })
  for (const s of [-1, 1]) { beam(f, dusk, [-.28 + s * .42, .25, 0], [-.28 + s * .08, .95, 0], .1, .1); beam(f, dusk, [-.28, .25, s * .42], [-.28, .95, s * .08], .1, .1) }
  // The long arm, its stay, and the stone that holds it level.
  for (const z of [-.09, .09]) f.block(lying(timber), [.06, 2.76, z], [2.36, .17, .1], { edge: .14 }); beam(f, timber, [-.22, 1.72, 0], [.56, 2.68, 0], .12, .13); f.middle(() => { for (const x of [-.9, -.28, .5, 1.14]) f.block(pig, [x, 2.76, 0], [.09, .2, .33], { edge: .15 }) })
  f.block(masonry(.2, 0x857d70), [-.95, 2.34, 0], [.38, .42, .42], { edge: .16 }); f.block(pig, [-.95, 2.34, 0], [.41, .08, .45], { edge: .1 }); f.block(pig, [-.95, 2.6, 0], [.07, .2, .16], { edge: .15 })
  f.keep(() => { links(f, pig, [1.1, 2.72, 0], [1.1, 2.38, 0], .05); f.rod(dark, [1.1, 2.8, -.17], .11, .11, .34, { round: 10, turn: SIDE }); f.bent(dark, [[1.1, 1.75, .56], [1.1, 2.1, .56], [1.1, 2.3, .4], [1.1, 2.38, 0], [1.1, 2.3, -.4], [1.1, 2.1, -.56], [1.1, 1.75, -.56]], .034, { round: 7, up: [1, 0, 0] }) }); f.both(() => f.rod(pig, [1.1, 1.75, .52], .075, .075, .09, { round: 9, turn: SIDE }))
})
const pot = thing('ladle:pot', f => {
  const clay = iron(0x554a44, 0x6b5a50), slag = plain(0x3a302b), hot = ember(0x8f4a22), melt = ember(0xa85a28)
  f.turned(clay, [0, 0, 0], [[0, -.74], [.27, -.73], [.33, -.62], [.39, -.2], [.43, .06], [.45, .12], [.385, .12], [.37, .02]], { round: 15 }); f.turned(melt, [0, .075, 0], [[.39, 0], [.2, .012], [0, .015]], { round: 14 }); f.fine(() => { for (const [x, z, r] of [[-.17, .12, .1], [.05, -.2, .08], [-.06, .24, .05]] as const) f.ball(slag, [x, .085, z], [r, .012, r * .7], { round: 7 }) })
  f.middle(() => { for (const y of [-.52, -.16]) band(f, pig, [0, y, 0], y < -.4 ? .348 : .4, .075, { round: 14 }) }); f.both(() => { f.rod(dark, [0, 0, .38], .05, .05, .2, { round: 8, turn: SIDE }); f.block(pig, [0, -.02, .415], [.2, .26, .05], { edge: .2 }) })
  // The lip it pours over, with the last drop still on it.
  f.keep(() => { f.plate(clay, [.5, .07, 0], [[-.12, -.13], [.16, 0], [.16, .035], [-.12, .035]], .2, { edge: .12 }); f.both(() => f.block(clay, [.51, .135, .085], [.29, .09, .035], { edge: .2, turn: [-.1, 0, 0] })); f.block(hot, [.5, .118, 0], [.34, .03, .13], { edge: 0 }) })
  f.fine(() => { f.ball(hot, [.672, .075, 0], [.02, .06, .03], { round: 6 }); f.bent(pig, [[-.42, -.1, 0], [-.52, -.16, 0], [-.52, -.44, 0], [-.37, -.5, 0]], .024, { round: 6 }) })
})
// ---- what rolls down on them ---------------------------------------------------------------------------------------------------------------
/** Straw that has been rolled up and tied, lying on its side. */
const bale = thing('bale', f => {
  const cut = matt(0x9b7f48), lines = matt(0x745a30)
  f.turned(thatch(0x9b8150, 0xb39a68), [0, 0, 0], [[.46, -.55], [.565, -.52], [.6, -.4], [.59, -.24], [.605, 0], [.59, .24], [.6, .4], [.565, .52], [.46, .55]], { round: 22, turn: SIDE, crease: 9 })
  // One has lain in the rain for longer than the others.
  f.sorts([1, 2], () => f.turned(thatch(0x837048, 0x988458), [0, 0, 0], [[.6, -.19], [.609, -.06], [.609, .06], [.6, .19]], { round: 22, turn: SIDE, crease: 9 }))
  for (const z of [-.24, .24]) f.keep(() => f.hoop(hemp, [0, 0, z], .592, .026, { round: 18, turn: SIDE }))
  f.both(() => {
    f.rod(cut, [0, 0, .53], .47, .45, .028, { round: 18, turn: SIDE }); f.middle(() => { const n = f.far ? 13 : 30; f.keep(() => f.bent(lines, Array.from({ length: n }, (_, k): Vec => { const a = k / (n - 1) * PI * 6.4, r = .05 + k / (n - 1) * .4; return [cos(a) * r, sin(a) * r, .557] }), .011, { round: 4, up: [0, 0, 1] })) })
    f.fine(() => { f.tufts(cut, [0, 0, .49], .56, 17, .12, { droop: -.3, wide: .055, turn: SIDE }); for (let k = 0; k < 7; k++) { const a = k * 2.4; f.blade(cut, [cos(a) * .59, sin(a) * .59, .05 + (k % 3) * .11], [cos(a + .16) * .68, sin(a + .16) * .68, .12 + (k % 3) * .15], .012, .4) } })
  })
})
/** Felled, and stripped of nothing but its branches. */
const log = thing('log', f => {
  const heart = wood(0xa98a5e, 0xb89a6c), ring = matt(0x80603c), n = [24, 16, 8][f.far], m = f.far === 0 ? 9 : f.far === 1 ? 4 : 2
  // Bark in long furrows: every other line of the net lies deeper.
  const rind = wood(0x5d4734, 0x745a42), r = (k: number, j: number) => .405 - j / m * .03 + .012 * sin(k * 1.1) + .01 * sin(j * 1.7 + k * .6) - (f.far ? 0 : (k % 2 ? .026 : 0) * (.6 + .5 * sin(k * 5.1 + j * 1.9)))
  const rows = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n }, (_, k): Vec => { const a = k / n * PI * 2, q = r(k, j); return [cos(a) * q, sin(a) * q, -1.22 + 2.44 * j / m] })), above = (k: number) => Math.abs(sin((k + .5) / n * PI * 2)) > .72
  // The grain follows the log above and below as well as on its sides.
  wrap(f, rind, rows, above); wrap(f, lying(rind), rows, k => !above(k))
  ;[[.9, -.42, .16], [2.3, .5, .12], [1.4, .1, .14]].forEach(([a, z, l], i) => f.sorts([[0, 3], [1, 2], [2, 4]][i], () => f.middle(() => f.at([0, 0, z], [0, a, 0], () => { f.pipe(rind, [.33, 0, 0], .085, .06, l, 7); f.pipe(heart, [.33 + l, 0, 0], .05, .048, .008, 7) }))))
  f.both(side => { f.rod(heart, [0, 0, 1.2], side ? .378 : .362, side ? .372 : .355, .03, { round: 16, turn: SIDE }); f.fine(() => { for (const q of [.09, .17, .25, .315]) f.turned(ring, [.012, -.008, 1.2305], [[q + .007, 0], [q - .007, .0005]], { round: 16, turn: SIDE }); f.block(ring, [.1, .05, 1.231], [.42, .012, .008], { edge: 0, turn: [0, .5, 0] }); f.block(ring, [-.08, .13, 1.231], [.28, .01, .008], { edge: 0, turn: [0, 2.2, 0] }) }) })
  f.sorts([1, 2, 4], () => f.middle(() => { f.ball(moss, [-.05, .335, -.6], [.17, .075, .36], { round: 9 }); f.ball(moss, [.13, .325, .3], [.12, .06, .24], { round: 8 }) })); f.sorts([0, 3], () => f.middle(() => f.block(heart, [.09, .385, .34], [.17, .03, .62], { edge: .3, turn: [0, 0, .02] })))
})
const lograck = thing('lograck', f => {
  // Two skids that run down to the front: the logs lie on them and only the stakes hold them.
  const top = (x: number) => .114 + (.58 - x) * .2125
  f.both(() => {
    beam(f, timber, [-1, top(-1) - .07, .82], [1.02, top(1.02) - .07, .82], .15, .14); f.block(pig, [-.94, top(-.94) - .07, .82], [.1, .19, .19], { edge: .15 }); f.block(timber, [-.86, .13, .82], [.17, .32, .16], { edge: .14 }); f.block(dusk, [-.18, .06, .82], [.16, .2, .2], { edge: .14 })
    beam(f, timber, [-.86, .2, .82], [-1.06, 1.2, .82], .13, .13); beam(f, dusk, [-1.38, .02, .82], [-1.02, .84, .82], .1, .1); f.middle(() => f.block(pig, [-1.02, 1, .82], [.17, .08, .17], { edge: .15, turn: [0, .2, 0] }))
    // The stake: driven in deep, and worn where the logs have knocked against it.
    f.at([1.07, 0, .98], [0, -.1, 0], () => { f.turned(worn, [0, -.05, 0], [[.075, 0], [.08, .3], [.07, .82], [.0, 1.0]], { round: 9 }); f.keep(() => band(f, pig, [0, .7, 0], .073, .06, { round: 9 })); f.middle(() => { f.hoop(hemp, [0, .57, 0], .08, .022, { round: 9 }); f.block(dusk, [-.03, .06, 0], [.34, .1, .3], { edge: .2 }) }) })
    f.fine(() => { nails(f, steel, [[-.5, top(-.5) - .05, .9], [.2, top(.2) - .05, .9]], .02); mossy(f, [-.92, .06, .95], [.13, .06, .1], 4) })
  })
  across(f, dusk, [-.99, .86, 0], [.1, .13, 1.9]); across(f, dusk, [-1.05, 1.13, 0], [.1, .12, 1.98]); across(f, dusk, [-.62, .24, 0], [.13, .13, 1.62]); f.middle(() => across(f, dusk, [.4, .06, 0], [.12, .11, 1.62]))
  // A rope from stake to stake, and a rag on it as a warning.
  f.keep(() => { f.bent(hemp, [[1.02, .57, .92], [1.05, .49, .45], [1.06, .46, 0], [1.05, .49, -.45], [1.02, .57, -.92]], .021, { round: 5 }); f.plate(red, [1.075, .34, .02], [[-.085, .13], [.085, .13], [.075, -.12], [0, -.05], [-.075, -.12]], .02, { edge: .2, turn: [PI / 2, 0, 0] }) })
})
const boulder = thing('boulder', f => {
  const grey = rock(0x7d766b, 0x968d7f), warm = rock(0x877b6a, 0xa2937e), deep = rock(0x655f58, 0x7a7268)
  f.rock(grey, [0, 0, 0], [.8, .74, .78], 7, { rough: .1 }); f.rock(warm, [.06, .05, -.05], [.79, .73, .77], 23, { rough: .115 }); f.middle(() => { f.rock(deep, [-.3, -.28, .28], [.5, .42, .46], 31, { rough: .16 }); f.rock(grey, [.34, .32, .3], [.42, .4, .4], 41, { rough: .16 }); f.rock(warm, [.1, -.36, -.42], [.42, .38, .36], 51, { rough: .16, fine: 0 }) })
  // The same stone once more in green, a hand higher and a little smaller: moss, wherever that comes out.
  f.rock(moss, [.0, .115, -.05], [.765, .69, .745], 23, { rough: .115 }); f.middle(() => f.rock(deep, [-.52, -.1, -.5], [.24, .2, .24], 61, { fine: 0 }))
})

// ---- what goes off, and what is locked away ------------------------------------------------------------------------------------------------
/** Staves, hoops, and a lid that lies a little deeper than its rim. */
const barrel = (f: Smith, look: Paint, hoops: Paint, r: number, high: number) => {
  f.turned(look, [0, 0, 0], f.far ? [[r * .8, 0], [r, high * .5], [r * .8, high], [0, high * .96]] : [[r * .8, 0], [r, high * .36], [r, high * .64], [r * .8, high], [r * .68, high], [r * .66, high * .93], [0, high * .93]], { round: 10, crease: 1.2 })
  if (f.far < 2) for (const t of [.14, .87]) f.turned(hoops, [0, high * t, 0], [[r * .9, -high * .04], [r * .9 + .016, -high * .034], [r * .9 + .016, high * .034], [r * .88, high * .04]], { round: 10, crease: 9 }); f.fine(() => { for (const t of [.31, .69]) f.turned(hoops, [0, high * t, 0], [[r + .004, -high * .028], [r + .004, high * .028]], { round: 10 }) })
}
const kegs = thing('kegs', f => {
  const staves = [wood(0x8b6948), wood(0x967350), wood(0x7d5e42)], warning = plain(0x964a3b), soot = matt(0x2c2623)
  // The sign for those who cannot read: a flame on red.
  const warned = (k: number, r: number, high: number, sign: number | null) => { barrel(f, staves[k % 3], pig, r, high); f.keep(() => f.turned(warning, [0, high * .5, 0], [[r + .003, -high * .15], [r + .003, high * .15]], { round: 10 })); if (sign !== null) f.middle(() => f.at([cos(sign) * (r + .012), high * .5, sin(sign) * (r + .012)], [sign + PI / 2, 0, 0], () => f.plate(soot, [0, 0, 0], [[0, .085], [.035, .035], [.055, -.01], [.042, -.055], [0, -.07], [-.042, -.055], [-.052, -.01], [-.022, .015], [-.028, .05]], .02, { edge: .1 }))) }
  for (const [x, z, r, h, k, sign] of [[-.24, -.4, .25, .54, 0, -.5], [-.22, .16, .26, .56, 1, null], [.26, -.12, .25, .54, 2, .1], [.22, .4, .22, .46, 0, null]] as const) f.at([x, 0, z], [k * 1.3, 0, 0], () => warned(k, r, h, sign === null ? null : sign - k * 1.3))
  f.at([-.08, .545, -.14], [.4, 0, .04], () => warned(1, .24, .52, null)); f.at([.32, .2, -.54], [.35, -PI / 2, 0], () => f.at([0, -.24, 0], () => warned(2, .2, .46, null)))
  // Out of the bung of the foremost one comes the fuse, and it is burning already.
  f.keep(() => { f.bent(plain(0x8f7d58), [[.2, .42, .38], [.22, .52, .41], [.29, .555, .46], [.38, .52, .5], [.44, .44, .5], [.45, .35, .46], [.4, .3, .4]], .012, { round: 5 }); f.ball(lamp(0xd98a45), [.4, .3, .4], [.03, .03, .03], { round: 6 }) })
  f.fine(() => { for (const [x, z, r] of [[.46, .16, .07], [.5, .28, .045], [.42, -.2, .05]] as const) f.ball(soot, [x, .005, z], [r, .012, r * .8], { round: 7 }); f.rod(dark, [-.2, .52, .16], .06, .075, .05, { round: 8 }); f.block(worn, [-.52, .22, .2], [.05, .5, .1], { edge: .2, turn: [0, -.2, 0] }) })
})
const chest = thing('chest', f => {
  const plank = lying(wood(0x74502f)), lining = plain(0x3b2526)
  f.mark('lid', [-.32, .5, 0]); f.block(dusk, [0, .055, 0], [.68, .09, .96], { edge: .15 }); for (const s of [-1, 1]) { f.block(plank, [s * .285, .28, 0], [.07, .4, .9], { edge: .1 }); f.block(plank, [0, .28, s * .42], [.6, .4, .07], { edge: .1 }) }
  f.block(lining, [0, .24, 0], [.52, .3, .8], { edge: 0 }); f.fine(() => { for (const s of [-1, 1]) for (const y of [.18, .32]) { f.block(dusk, [s * .321, y, 0], [.008, .012, .88], { edge: 0 }); f.block(dusk, [0, y, s * .456], [.56, .012, .008], { edge: 0 }) } })
  // Iron at every corner, three straps, and feet of brass.
  for (const s of [-1, 1]) { for (const z of [-.44, .44]) f.block(pig, [s * .3, .28, z], [.09, .44, .09], { edge: .2 }); f.keep(() => { for (const z of [-.24, .24]) f.block(pig, [s * .325, .27, z], [.025, .42, .075], { edge: .2 }) }); f.block(pig, [s * .3, .475, 0], [.085, .05, .94], { edge: .15 }); f.block(pig, [0, .475, s * .435], [.6, .05, .085], { edge: .15 }) }
  f.both(() => { f.middle(() => { for (const x of [-.27, .27]) f.ball(brass, [x, .02, .41], [.06, .045, .06], { round: 7 }); f.hoop(brass, [0, .3, .49], .085, .016, { round: 10, turn: [0, 0, PI / 2], from: 0, to: .5 }) }) }); nails(f, brass, [-.24, .24].flatMap((z): Vec[] => [[.34, .14, z], [.34, .4, z]]), .016)
  f.keep(() => { f.plate(brass, [.35, .36, 0], [[-.075, .09], [.075, .09], [.085, -.02], [0, -.11], [-.085, -.02]], .025, { edge: .3, turn: [PI / 2, 0, 0] }) }); f.fine(() => { f.ball(plain(0x1c1512), [.364, .37, 0], [.008, .018, .018], { round: 6 }); f.block(plain(0x1c1512), [.364, .335, 0], [.01, .05, .016], { edge: 0 }) })
  // The bottom of it: a few coins that nobody has bothered to pick up.
  f.fine(() => { for (let k = 0; k < 5; k++) f.rod(gold, [sin(k * 2.7) * .16, .39, cos(k * 1.9) * .28], .036, .036, .012, { round: 8, turn: [0, sin(k) * .15, 0] }) })
})
const lid = thing('chest:lid', f => {
  const plank = lying(wood(0x7b5634)), arc = (k: number, n: number): Point2[] => Array.from({ length: n }, (_, i) => { const a = PI * i / (n - 1); return [.32 - cos(a) * .335 * k, .02 + sin(a) * .235 * k] }), n = f.far ? 6 : 11
  f.plate(plank, [0, 0, 0], arc(1, n), .92, { edge: .02 }); for (const z of [-.24, .24]) f.keep(() => f.plate(pig, [0, 0, z], arc(1.06, n), .08, { edge: .15 })); for (const z of [-.45, .45]) f.plate(pig, [0, 0, z], arc(1.07, n), .06, { edge: .2 }); f.block(pig, [.32, .025, 0], [.7, .05, .95], { edge: .15 })
  f.block(plain(0x4a2e2c), [.32, -.004, 0], [.56, .012, .82], { edge: 0 }); f.fine(() => { for (const z of [-.24, .24]) for (let k = 1; k < 5; k++) { const a = PI * k / 5; f.ball(brass, [.32 - cos(a) * .356, .02 + sin(a) * .25, z], [.017, .017, .017], { round: 5 }) } })
  f.keep(() => { f.block(brass, [.675, .0, 0], [.03, .15, .1], { edge: .3 }); f.hoop(brass, [.7, -.05, 0], .032, .012, { round: 8, turn: [PI / 2, 0, PI / 2] }) })
}, { coarse: 1 })
/** Seen only by whoever has chosen well. */
const hoard = thing('chest:hoard', f => {
  f.ball(gold, [0, 0, 0], [.25, .15, .38], { round: 12, from: .5 }); f.keep(() => { for (let k = 0; k < (f.far ? 5 : 16); k++) { const a = k * 2.4, r = .06 + (k % 5) * .045; f.rod(gold, [cos(a) * r, .13 - r * r * 1.3, sin(a) * r * 1.5], .04, .04, .012, { round: 8, turn: [a, sin(k * 1.7) * .5, cos(k * 2.3) * .4] }) } })
  f.keep(() => { f.gem(gem(0x8f4550), [.1, .1, .12], .045, .09, { sides: 6, turn: [.4, .5, 0] }); f.gem(gem(0x4f7a9c), [-.06, .12, -.16], .04, .08, { sides: 6, turn: [1, .4, .3] }); f.turned(gold, [.02, .1, -.02], [[.045, 0], [.012, .03], [.012, .08], [.05, .12], [.06, .19], [.05, .19], [.02, .1]], { round: 9, turn: [0, .35, .2] }) }); f.fine(() => { for (let k = 0; k < 7; k++) f.ball(plain(0xd8d0c0), [.13 + sin(k * .6) * .05, .1 - k * .012, -.1 - k * .034], [.017, .017, .017], { round: 5 }) })
}, { coarse: 1 })

// ---- the ore cart --------------------------------------------------------------------------------------------------------------------------
const minecart = thing('minecart', f => {
  const plank = lying(timber), soot = plain(0x2b2521); f.mark('ore', [0, .35, 0])
  for (const z of [-.23, .23]) f.block(lying(dusk), [0, .245, z], [1.2, .1, .1], { edge: .15 }); f.block(soot, [0, .32, 0], [.96, .05, .62], { edge: 0 })
  // Boards that lean outwards, with a rim of iron.
  for (const s of [-1, 1]) {
    for (const [y, t] of [[.4, 0], [.54, .5], [.68, 1]] as const) { const low = t === .5 ? .01 : 0, look = low ? lying(dusk) : plank; f.block(look, [0, y, s * (.345 + t * .06 - low)], [1 + t * .12, .138, .05], { edge: 0, lean: [0, s * .024] }); f.block(look, [s * (.5 + t * .06 - low), y, 0], [.05, .138, .66 + t * .12], { edge: 0, lean: [s * .024, 0] }) }
    f.block(pig, [0, .755, s * .42], [1.22, .045, .07], { edge: .2 }); f.block(pig, [s * .585, .755, 0], [.07, .045, .82], { edge: .2 })
    for (const x of [-.27, .27]) f.middle(() => f.block(pig, [x, .54, s * .378], [.075, .43, .055], { edge: .15, lean: [0, s * .075] })); for (const x of [-1, 1]) f.block(pig, [x * .53, .54, s * .37], [.085, .43, .085], { edge: .15, lean: [x * .065, s * .06] })
    // Wheels with a flange on the inner side, for rails.
    f.keep(() => { for (const x of [-.34, .34]) f.at([x, .17, s * .405], [0, 0, s * PI / 2], () => { f.turned(dark, [0, 0, 0], f.far > 1 ? [[.195, -.05], [.16, .03], [0, .04]] : [[.195, -.05], [.195, -.03], [.162, -.022], [.158, .03], [.115, .03], [.11, .005], [.05, .005], [.045, .05], [0, .055]], { round: 11, crease: 1 }); f.fine(() => { for (let k = 0; k < 4; k++) f.at([0, .018, 0], [k * PI / 2, 0, 0], () => f.block(pig, [.085, 0, 0], [.07, .02, .035], { edge: 0 })) }) }) })
    f.block(dusk, [s * .59, .245, 0], [.08, .12, .62], { edge: .15 }); f.middle(() => { f.block(pig, [s * .66, .245, 0], [.14, .06, .1], { edge: .2 }); f.hoop(pig, [s * .74, .245, 0], .045, .016, { round: 9, turn: s > 0 ? [0, 0, 0] : SIDE }); nails(f, steel, [-.27, .27].flatMap((x): Vec[] => [[x, .4, s * .39], [x, .67, s * .43]]), .016, SIDE) })
  }
  for (const x of [-.34, .34]) f.rod(pig, [x, .17, -.38], .032, .032, .76, { round: 6, turn: SIDE }); f.middle(() => { f.bent(pig, [[-.1, .2, .46], [-.12, .46, .5], [-.2, .86, .54]], .018, { round: 5 }); f.rod(worn, [-.2, .84, .54], .028, .024, .13, { round: 7, turn: [0, .2, 0] }) })
})
const ore = thing('minecart:ore', f => {
  const lumps = [rock(0x5f5854, 0x7a726b), rock(0x6c6259, 0x877a6c), rock(0x524d4e, 0x6a6462)]
  for (const [x, y, z, r, k] of [[-.3, .24, -.14, .2, 0], [.06, .26, .12, .22, 1], [.34, .24, -.08, .19, 2], [-.1, .34, -.12, .19, 1], [-.32, .26, .16, .17, 2], [.3, .27, .17, .16, 0], [.18, .38, -.12, .15, 1], [-.02, .46, .02, .15, 0]] as const) f.rock(lumps[k], [x, y, z], [r, r * .82, r * .92], x * 50 + 31, { rough: .2, fine: 0 })
  f.block(lumps[2], [0, .13, 0], [.96, .24, .6], { edge: .1 })
  // The reason why anybody goes down there.
  f.keep(() => { for (const [x, y, z, r, tall, yaw, lean, c] of [[-.04, .5, .02, .06, .34, .3, .2, 0], [.08, .46, -.05, .045, .27, 2, .6, 0], [-.14, .42, .02, .045, .25, 4, .6, 1], [.32, .34, .04, .045, .26, .4, .55, 1], [-.33, .32, -.02, .05, .27, 3.4, .5, 0], [-.24, .32, .2, .035, .19, 1.7, .6, 1]] as const) f.at([x, y, z], [yaw, 0, 0], () => f.gem(gem([0x7fa3b8, 0x77759f][c], [0xb4ccd6, 0xa3a5c8][c]), [0, 0, 0], r, tall, { sides: 6, turn: [0, -lean, 0], foot: 0 })) })
  f.fine(() => { for (const [x, y, z] of [[.2, .5, -.05], [-.2, .47, -.13], [.04, .42, .27], [.4, .38, .05]] as const) f.ball(gold, [x, y, z], [.03, .022, .03], { round: 5 }) })
}, { coarse: 1 })
/** A piece of the way out of the pit. It stays where it is when the cart goes. */
const rail = thing('minecart:rail', f => {
  for (let k = 0; k < 6; k++) f.block(k % 2 ? dusk : wood(0x5f4b38), [-1.02 + k * .4, .0, ((k * 5) % 3 - 1) * .025], [.15, .09, 1.14], { edge: .16, turn: [((k * 7) % 5 - 2) * .02, 0, 0] })
  f.both(() => { f.keep(() => { f.block(dark, [0, .06, .385], [2.3, .035, .085], { edge: 0 }); f.block(steel, [0, .1, .385], [2.3, .05, .035], { edge: 0 }) }); nails(f, pig, [-1.02, -.62, -.22, .18, .58, .98].flatMap((x): Vec[] => [[x, .07, .45], [x, .07, .32]]), .015) })
  f.middle(() => { for (const [x, z, r] of [[-.8, .1, .07], [-.42, -.16, .06], [-.05, .14, .07], [.4, -.08, .06], [.78, .16, .055], [.02, .66, .06], [-.6, -.68, .07], [.8, -.64, .05]] as const) f.rock(rock(0x6c655c), [x, .02, z], [r, r * .6, r], x * 30 + 25, { fine: 0 }) })
}, { coarse: 1 })
// ---- fire and brew -------------------------------------------------------------------------------------------------------------------------
const coal = rock(0x39322f), glow = ember(0x7c3a1c)
const brazier = thing('brazier', f => {
  f.at([0, 0, 0], [.4, 0, 0], () => f.around(3, 1, (_, yaw) => f.at([0, 0, 0], [yaw, 0, 0], () => {
    f.keep(() => f.bent(pig, [[.45, .015, 0], [.4, .05, 0], [.24, .3, 0], [.17, .6, 0], [.26, .88, 0], [.4, 1.02, 0]], [.03, .034, .03, .03, .032, .024], { round: 6 })); f.middle(() => { f.ball(brass, [.455, .03, 0], [.05, .035, .05], { round: 7 }); })
  })))
  f.hoop(pig, [0, .46, 0], .2, .022, { round: 12 }); f.turned(dark, [0, .18, 0], [[0, 0], [.05, .03], [.02, .1], [.06, .16], [.02, .24], [0, .3]], { round: 8 }); f.fine(() => f.around(3, .1, ([x, , z], yaw) => f.at([x, .46, z], [yaw, 0, 0], () => f.block(pig, [0, 0, 0], [.2, .02, .025], { edge: 0 })), .2))
  f.turned(iron(0x3f4046, 0x575a61), [0, 0, 0], [[0, .76], [.12, .77], [.3, .86], [.41, 1.02], [.445, 1.13], [.455, 1.15], [.405, 1.15], [.33, 1.02], [0, .98]], { round: 18 }); f.keep(() => f.hoop(brass, [0, 1.14, 0], .442, .021, { round: 18, tall: 1.2 }))
  f.fine(() => { f.around(9, .435, ([x, , z], yaw) => f.at([x, 1.02, z], [yaw, 0, 0], () => f.block(brass, [-.02, 0, 0], [.03, .09, .05], { edge: .3, turn: [0, -.35, 0] }))) })
  for (let k = 0; k < 9; k++) { const a = k * 2.4, r = k ? .12 + (k % 3) * .085 : 0; f.rock(k % 3 ? coal : glow, [cos(a) * r, 1.07 + (k % 2) * .02 - r * .06, sin(a) * r], [.11, .08, .1], k + 3, { rough: .24, fine: 0 }) }
})
/** Far away three bends are enough. */
const plainest = <T,>(f: Smith, path: readonly T[]): readonly T[] => f.far > 1 ? [path[0], path[1], path[path.length - 1]] : path
/** Tongues of a fire that has no colour of its own to speak of: it takes on whatever it is told to burn with. */
const flame = thing('brazier:flame', f => {
  const outer = lamp(0xa87a4e, 0xb8925e), core = lamp(0xc9ad7e, 0xd2bd92); f.keep(() => {
    for (let k = 0; k < 7; k++) { const a = k / 7 * PI * 2, h = .4 + ((k * 3) % 7) * .055, r = .17, c = cos(a), d = sin(a), e = cos(a + .9), g = sin(a + .9); stick(f, outer, plainest<Vec>(f, [[c * r * .8, -.05, d * r * .8], [c * r * 1.5, h * .22, d * r * 1.5], [c * r * 1.05 + e * .05, h * .55, d * r * 1.05 + g * .05], [c * r * 1.05 + e * .12, h * .82, d * r * 1.05 + g * .12], [c * r * .5 + e * .2, h, d * r * .5 + g * .2]]), plainest(f, [.05, .08, .05, .022, .003]), 5) }
    stick(f, core, plainest<Vec>(f, [[0, -.05, 0], [.02, .16, .01], [-.03, .42, -.02], [.035, .66, .02], [0, .88, 0]]), plainest(f, [.11, .14, .09, .036, .003]), 7)
  })
}, { coarse: 1 })
const LOOKING: Vec = [PI / 2, 0, 0]
/** What the four jars hold, as they stand on the board from left to right: a frog, a toadstool, a tuft of moongrass, a scale of a dragon. */
const jars = (f: Smith, [x, y, z]: Vec) => [-.27, -.09, .09, .27].forEach((at, k) => f.at([x + at, y, z], [k * .7, 0, 0], () => {
  f.turned(plain([0x747d48, 0x95656a, 0x6c80a0, 0xb0803c][k]), [0, 0, 0], [[.066, 0], [.072, .03], [.071, .09]], { round: 8 }); f.fine(() => f.turned(glass(0x8fa09a), [0, 0, 0], [[.071, .09], [.07, .14], [.05, .175]], { round: 8 })); f.middle(() => { f.rod(worn, [0, .168, 0], .05, .046, .04, { round: 7 }) })
  f.fine(() => { if (k === 0) f.ball(plain(0x7d8a4a), [.0, .11, 0], [.05, .03, .045], { round: 6 }); if (k === 1) f.ball(plain(0x94453c), [0, .125, 0], [.045, .03, .045], { round: 6, from: .45 }); if (k === 2) f.tufts(plain(0x9aaac4), [0, .1, 0], .02, 5, .05, { droop: -.6, wide: .4 }); if (k === 3) f.ball(gem(0xb9853c), [0, .115, 0], [.012, .04, .035], { round: 6 }) })
}))
const cauldron = thing('cauldron', f => {
  f.mark('brew', [0, .95, 0]); f.middle(() => f.around(8, .6, ([x, , z], _, k) => f.rock(k % 3 ? rock(0x6f685e) : rock(0x7d7569), [x, .05, z], [.13, .11, .12], k + 11, { rough: .22, fine: 0 })))
  // Embers under it, and what is left of a few logs.
  f.turned(matt(0x2a2421), [0, -.01, 0], [[.56, 0], [.5, .04], [0, .06]], { round: 12 }); for (let k = 0; k < (f.far ? 3 : 6); k++) { const a = k * 1.05 + .3; f.at([cos(a) * .3, .08, sin(a) * .3], [a, .24, 0], () => { f.pipe(k % 2 ? dusk : wood(0x3d3029), [-.26, 0, 0], .045, .05, .5, 5) }) } f.around(4, .22, ([x, , z], _, k) => f.rock(glow, [x, .1, z], [.1, .06, .09], k + 5, { fine: 0 }), .5)
  const iron_ = iron(0x35363b, 0x4a4c52); f.around(3, 1, (_, yaw) => f.at([0, 0, 0], [yaw + .5, 0, 0], () => f.keep(() => stick(f, pig, [[.36, .5, 0], [.5, .4, 0], [.56, .2, 0], [.62, -.02, 0]], [.05, .046, .04, .034], 6))))
  f.turned(iron_, [0, 0, 0], [[0, .27], [.2, .29], [.4, .42], [.5, .62], [.485, .82], [.43, .91], [.45, .97], [.5, 1.0], [.5, 1.035], [.44, 1.035], [.42, .93]], { round: 18 }); f.middle(() => { f.hoop(pig, [0, 1.02, 0], .485, .028, { round: 14 }); f.both(() => f.keep(() => f.hoop(pig, [0, .86, .53], .095, .02, { round: 8, turn: [0, .0, .5] }))) }); f.fine(() => f.turned(pig, [0, .68, 0], [[.488, -.02], [.504, 0], [.488, .02]], { round: 18 }))
  // A spoon, longer than an arm.
  f.keep(() => { f.bent(worn, [[.02, .9, -.1], [.2, 1.16, .05], [.36, 1.4, .18]], [.028, .024, .028], { round: 6 }) })
  // The board with the four jars.
  f.at([0, 0, -.78], () => { f.block(lying(timber), [0, .43, 0], [.82, .05, .24], { edge: .15 }); for (const x of [-.33, .33]) { f.block(dusk, [x, .2, 0], [.07, .42, .2], { edge: 0 }); f.block(dusk, [x, .02, 0], [.1, .06, .28], { edge: 0 }) } f.middle(() => f.block(lying(dusk), [0, .16, 0], [.62, .05, .06], { edge: 0 })); jars(f, [0, .455, 0]) })
  // A skull on a stump, with a candle of its own.
  f.at([.1, 0, .86], [.5, 0, 0], () => { f.turned(wood(0x5f4a36), [0, -.02, 0], [[.17, 0], [.14, .08], [.135, .3], [0, .31]], { round: 9 }); f.middle(() => { const white = plain(0xc4b89c), black = plain(0x241d18); f.ball(white, [0, .385, 0], [.085, .08, .075], { round: 8 }); f.block(white, [.06, .335, 0], [.06, .05, .075], { edge: .3 }); f.both(() => f.ball(black, [.078, .385, .03], [.014, .022, .02], { round: 6 })); f.rod(plain(0xcfc3a0), [-.01, .45, 0], .024, .02, .09, { round: 7 }); f.keep(() => f.ball(lamp(0xd9a45a), [-.01, .57, 0], [.012, .03, .012], { round: 5 })) }) })
})
const brew = thing('cauldron:brew', f => {
  const thick = slime(0xb4b09c), foam = plain(0xd8d4c4); f.turned(thick, [0, 0, 0], [[.43, -.02], [.42, .0], [.24, .012], [.1, -.012], [0, -.03]], { round: 18, crease: 9 })
  f.middle(() => { for (const s of [0, PI]) f.bent(foam, Array.from({ length: 8 }, (_, k): Vec => { const a = s + k * .52, r = .08 + k * .045; return [cos(a) * r, .008, sin(a) * r] }), [.006, .014, .018, .02, .018, .014, .01, .004], { round: 5, flat: .4 }) })
  f.keep(() => { for (const [a, r, q] of [[.4, .3, .06], [1.5, .2, .04], [2.6, .33, .05], [3.9, .24, .068], [5.2, .34, .038], [5.7, .12, .045]] as const) f.ball(thick, [cos(a) * r, .008, sin(a) * r], [q, q * .8, q], { round: 8 }) })
}, { coarse: 1 })

// ---- light -------------------------------------------------------------------------------------------------------------------------------
const prism = thing('prism', f => {
  f.mark('gem', [0, .6, 0]); f.turned(masonry(.24), [0, -.03, 0], [[.7, 0], [.68, .17]], { round: 8 }); f.turned(pale, [0, .13, 0], [[.69, 0], [.68, .04], [.55, .05], [0, .05]], { round: 8 }); f.turned(masonry(.2), [0, .17, 0], [[.53, 0], [.5, .15]], { round: 8 }); f.turned(pale, [0, .31, 0], [[.53, 0], [.51, .045], [0, .05]], { round: 8 })
  // A ring with marks, as on an instrument, and a foot for it to turn on.
  f.keep(() => f.turned(brass, [0, .355, 0], [[.44, 0], [.44, .02], [.36, .022], [.355, 0]], { round: 24 })); f.fine(() => f.around(16, .4, ([x, , z], yaw, k) => f.at([x, .38, z], [yaw, 0, 0], () => f.block(k % 4 ? dark : steel, [0, 0, 0], [k % 4 ? .04 : .07, .008, .012], { edge: 0 }))))
  f.turned(brass, [0, .35, 0], [[.2, 0], [.17, .04], [.09, .08], [.075, .15], [.12, .2], [.13, .25], [0, .255]], { round: 14 }); f.middle(() => { for (const [x, z] of [[.56, .22], [-.4, -.46]] as const) mossy(f, [x, .19, z], [.13, .035, .12], x * 20 + 21) })
})
const crystal = thing('prism:gem', f => {
  f.both(() => f.keep(() => stick(f, brass, [[0, .02, 0], [0, .06, .22], [0, .2, .4], [0, .5, .44], [0, .8, .42]], [.05, .042, .034, .03, .034], 7)))
  f.both(() => { f.rod(steel, [0, .78, .26], .026, .026, .2, { round: 7, turn: SIDE }); f.ball(brass, [0, .8, .45], [.05, .05, .04], { round: 8 }) }); f.middle(() => f.hoop(brass, [0, .78, 0], .3, .024, { round: 18, turn: AHEAD }))
  // White light goes in, and it is all in there.
  const hues = [0xb87c74, 0xb99e62, 0x8fa988, 0x709db2, 0x7f85b8, 0xa27da8], ring = (y: number, r: number, k: number): Vec => { const a = k / 6 * PI * 2; return [cos(a) * r, y, sin(a) * r] }
  hues.forEach((c, k) => { const p: Vec[] = [], n: Vec[] = [], t: number[] = [], face = (...q: Vec[]) => { const [a, b, d] = q, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], g = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], m: Vec = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = hypot(m[0], m[1], m[2]), at = p.length; for (const v of q) { p.push(v); n.push([m[0] / l, m[1] / l, m[2] / l]) } for (let i = 2; i < q.length; i++) t.push(at, at + i - 1, at + i) }
    face([0, 1.42, 0], ring(1.02, .175, k + 1), ring(1.02, .175, k)); face(ring(1.02, .175, k), ring(1.02, .175, k + 1), ring(.6, .2, k + 1), ring(.6, .2, k)); face(ring(.6, .2, k), ring(.6, .2, k + 1), [0, .2, 0]); f.mesh(gem(blend(0xa9b8be, c, .65), blend(0xc6d0d2, c, .4)), p, n, t) })
  // The glass that sends it on.
  f.keep(() => { f.hoop(brass, [.5, .78, 0], .16, .026, { round: 14, turn: AHEAD }); f.ball(glass(0xaebfc4), [.5, .78, 0], [.035, .15, .15], { round: 12 }) }); f.both(() => f.bent(brass, [[.0, .5, .2], [.26, .58, .17], [.49, .72, .15]], .018, { round: 5 }))
}, { coarse: 1 })
const lectern = thing('lectern', f => {
  f.mark('tome', [0, 1.01, 0]); f.turned(masonry(.2, 0x7f786f), [0, -.02, 0], [[.4, 0], [.38, .1]], { round: 8 }); f.turned(pale, [0, .08, 0], [[.39, 0], [.33, .06], [0, .07]], { round: 8 })
  f.turned(dusk, [0, .13, 0], [[.17, 0], [.18, .05], [.1, .1], [.075, .2], [.1, .32], [.1, .42], [.07, .52], [.09, .62], [.2, .68], [0, .7]], { round: 10 }); f.middle(() => { for (let k = 0; k < 4; k++) f.at([0, 0, 0], [k * PI / 2 + PI / 4, 0, 0], () => f.bent(timber, [[.1, .62, 0], [.2, .72, 0], [.29, .84, 0]], [.035, .032, .02], { round: 5 })) }); f.keep(() => f.hoop(brass, [0, .5, 0], .108, .018, { round: 10 }))
  // The desk leans towards whoever dares to read.
  f.at([0, .94, 0], [0, -.52, 0], () => {
    f.block(lying(timber), [0, -.03, 0], [.62, .055, .92], { edge: .2 }); f.block(dusk, [.3, .015, 0], [.045, .07, .92], { edge: .2 }); f.middle(() => { f.both(() => { f.block(brass, [-.28, -.03, .43], [.09, .07, .09], { edge: .2 }); f.block(brass, [.28, -.03, .43], [.09, .07, .09], { edge: .2 }) }) })
  })
  // It has been chained up for good reasons. The candle burns in any wind.
  f.keep(() => { links(f, pig, [-.02, .9, -.48], [.1, .56, -.38], .03); links(f, pig, [.1, .56, -.38], [.08, .62, -.09], .03) }); f.ball(pig, [-.02, .93, -.47], [.03, .03, .025], { round: 6 })
  f.keep(() => { f.bent(brass, [[-.22, 1.02, .44], [-.24, 1.0, .53], [-.26, 1.09, .55]], .014, { round: 5 }); f.rod(brass, [-.26, 1.08, .55], .045, .05, .02, { round: 8 }); f.rod(plain(0xcfc3a0), [-.26, 1.1, .55], .024, .02, .1, { round: 7 }); f.ball(lamp(0xd9a45a), [-.26, 1.235, .55], [.012, .032, .012], { round: 5 }) })
})
const tome = thing('lectern:tome', f => f.at([0, -.03, 0], [0, -.52, 0], () => {
  const board = leather(0x6c6058), page = paper(0xc9c0ac), line = matt(0x5c534a), half = f.far ? [[0, .02], [.2, .085], [.4, .025], [.4, 0], [0, 0]] : [[0, .025], [.05, .07], [.14, .092], [.26, .085], [.4, .035], [.4, 0], [0, 0]]
  f.block(board, [0, .015, 0], [.56, .03, .92], { edge: .3 }); f.block(board, [0, .012, 0], [.57, .05, .07], { edge: .3 }); f.keep(() => { for (const s of [-1, 1]) f.plate(page, [0, .03, 0], half.map(([z, y]): Point2 => [z * s, y]), .5, { edge: .02, turn: LOOKING }) })
  f.both(side => {
    f.middle(() => { for (const x of [-.25, .25]) f.block(brass, [x, .02, .43], [.08, .045, .08], { edge: .25 }) })
    f.fine(() => { for (let k = 0; k < 6; k++) { const wide = side ? .25 : k < 3 ? .12 : .25; f.block(line, [-.18 + k * .068, .108, side ? .2 : k < 3 ? .27 : .2], [.014, .006, wide], { edge: 0, turn: [0, 0, .16] }) } })
  })
  // One large sign; nobody should look at it for long.
  f.keep(() => { f.hoop(line, [-.1, .124, .12], .055, .009, { round: 10, turn: [0, 0, -.05] }); f.block(line, [-.1, .124, .12], [.1, .008, .014], { edge: 0, turn: [.6, 0, 0] }) }); f.keep(() => f.bent(red, [[-.27, .1, -.05], [.0, .103, -.05], [.27, .085, -.05], [.33, -.03, -.06], [.36, -.1, -.05]], .02, { round: 4, flat: .25 }))
  f.keep(() => links(f, pig, [-.22, .02, -.47], [-.05, -.11, -.5], .028))
}), { coarse: 1 })

// ---- old stones ----------------------------------------------------------------------------------------------------------------------------
/** The field on which a sign can be cut lies exactly here and leans back like this: the signs of the riddles are laid on it. */
const FIELD: Vec = [.029, .755, 0], LEANS = .611
const runestone = thing('runestone', f => {
  const body = rock(0x74706a, 0x938f85), flat = rock(0xa29b89, 0xb4ad9b), front = (y: number) => .27 - (Math.max(.41, y) - .41) * .7
  f.mark('rune', [0, 0, 0]); const many = [14, 10, 7][f.far], heights = f.far ? [-.06, .4, .95, 1.22] : [-.06, .14, .4, .66, .92, 1.1, 1.24]
  // It leans, it is thicker on one side, and frost has taken a corner off it.
  wrap(f, body, [...heights.map((y, j) => { const t = Math.max(0, y) / 1.3, ahead = y < .4 ? .27 + (.4 - y) * .3 : front(y), behind = -.4 + t * .04, w = (.54 - t * .07) * (y > 1 ? 1 - (y - 1) * 1.15 : 1), x = (ahead + behind) / 2, h = (ahead - behind) / 2; return Array.from({ length: many }, (_, k): Vec => { const a = (k + .5) / many * PI * 2, c = cos(a), d = sin(a), q = 1 / Math.max(Math.abs(c), Math.abs(d)) ** .82, r = 1 + (sin(k * 2.7 + j * 1.3) + sin(k * 1.1 - j * 2.1)) * .022 * (c > .6 && j > 1 ? 0 : 1); return [x + c * h * q * r - .012, y + (y > 1 ? d * .05 : 0), d * w * q * r] }) }), Array.from({ length: many }, (): Vec => [-.33, 1.28, .02])])
  f.at(FIELD, [0, LEANS, 0], () => { f.turned(flat, [0, 0, 0], [[.385, -.07], [.385, -.012], [.37, 0], [0, 0]], { round: 24, turn: AHEAD }) })
  for (const [x, z, r, k] of [[.3, .5, .15, 1], [.36, -.42, .12, 2], [-.36, .46, .17, 3], [-.4, -.42, .13, 4]] as const) f.middle(() => f.rock(rock(0x6b665e), [x, r * .3, z], [r, r * .7, r * .9], k * 9, { rough: .24, fine: 0 })); f.ball(moss, [-.27, 1.2, -.14], [.12, .055, .2], { round: 9, turn: [0, -.3, .2] }); f.ball(moss, [-.31, 1.2, .1], [.1, .05, .13], { round: 8, turn: [0, 0, -.12] }); f.middle(() => { f.ball(moss, [-.1, .12, .52], [.24, .12, .07], { round: 8 }); f.ball(moss, [-.39, .7, .2], [.05, .22, .18], { round: 8 }) })
  // Cut lines around the field, dark as long as nothing wakes them.
  const cut = matt(0x33312f); f.middle(() => f.at(FIELD, [0, LEANS, 0], () => { f.hoop(cut, [.001, 0, 0], .315, .009, { round: 20, turn: AHEAD }); for (let k = 0; k < 8; k++) f.at([0, 0, 0], [0, 0, k * PI / 4], () => f.block(cut, [.001, .336, 0], [.008, .04, .016], { edge: 0 })) }))
})
const rune = thing('runestone:rune', f => {
  const light = lamp(0x86aeb8); f.keep(() => f.at(FIELD, [0, LEANS, 0], () => { f.hoop(light, [.007, 0, 0], .315, .012, { round: 20, turn: AHEAD }); for (let k = 0; k < 8; k++) f.at([0, 0, 0], [0, 0, k * PI / 4], () => f.block(light, [.008, .336, 0], [.012, .046, .02], { edge: 0 })) }))
  // Four signs in the corners of the field, and a line of them below.
  f.middle(() => f.at([.315, .24, 0], [0, .28, 0], () => { const strokes: readonly (readonly [number, number, number, number])[] = [[-.3, .07, -.3, -.07], [-.3, .07, -.24, .02], [-.3, 0, -.24, -.05], [-.12, .07, -.06, -.07], [-.06, .07, -.12, -.07], [.06, .07, .06, -.07], [.06, .07, .12, .03], [.06, 0, .12, .03], [.24, -.07, .27, .07], [.27, .07, .3, -.07], [.245, -.01, .295, -.01]]; for (const [z, y, u, v] of strokes) stick(f, light, [[.0, y, -z], [.0, v, -u]], .013, 4) }))
}, { coarse: 1 })
/** Between claws of stone that nobody has carved hangs the heart of something. */
const core = thing('core', f => {
  const slag = rock(0x39343a, 0x4a4349), claw = plain(0x3d353b, 0x5a4d50), tip = bone(0x8b7f78), vein = lamp(0x9c452a); f.mark('orb', [0, 1.25, 0]); const n = [18, 11, 7][f.far]
  wrap(f, slag, [[1, -.04], [.93, .1], [.74, .2], [.6, .36], [.47, .44], [.3, .4], [.0, .38]].map(([r, y], j) => Array.from({ length: n }, (_, k): Vec => { const a = k / n * PI * 2, q = r * (1 + (sin(k * 2.3 + j) + sin(k * 1.3 - j * 1.7)) * .045); return [cos(a) * q, y + sin(k * 1.9 + j * 2) * .02, sin(a) * q] })))
  f.keep(() => f.around(4, 1, (_, yaw) => f.at([0, 0, 0], [yaw + PI / 4, 0, 0], () => {
    f.bent(claw, [[.66, .05, 0], [.86, .42, 0], [.93, .9, 0], [.86, 1.42, 0], [.62, 1.86, 0]], [.17, .15, .115, .088, .06], { round: 8, flat: 1.15 }); f.horn(tip, [[.65, 1.83, 0], [.55, 1.99, 0], [.4, 2.1, 0]], .064, { round: 7 })
    f.middle(() => { for (const [x, y, r] of [[.99, .62, .1], [1.0, .98, .08], [.92, 1.36, .07]] as const) thorn(f, claw, [x - .05, y - .04, 0], [x + .09, y + .13, 0], r * .62, 6) }); f.fine(() => stick(f, vein, [[.74, .3, .02], [.775, .52, -.03], [.815, .74, .03], [.815, .98, -.02], [.79, 1.2, .02]], [.012, .018, .016, .013, .003], 4))
  })))
  // Where it touches the ground the stone has burst, and it glows down there.
  f.middle(() => { for (let k = 0; k < 7; k++) { const a = k * .9 + .2, w = (r: number, d: number, y: number): Vec => [cos(a + d) * r, y, sin(a + d) * r]; stick(f, vein, [w(.38, 0, .45), w(.56, .1, .4), w(.7, -.04, .255), w(.9, .06, .14), w(1.0, .0, .02)], [.012, .021, .021, .017, .004], 4) } }); f.turned(ember(0x742616), [0, .4, 0], [[.34, 0], [0, .03]], { round: 12 }); f.mark('glow', [0, .55, 0])
  f.fine(() => { for (const [a, r, q] of [[.4, 1.0, .1], [2.1, .98, .12], [3.6, 1.02, .09], [5.1, .96, .11]] as const) f.rock(slag, [cos(a) * r, .04, sin(a) * r], [q, q * .8, q], a * 9, { fine: 0 }) })
})
const orb = thing('core:orb', f => {
  f.ball(ember(0x862a18), [0, 0, 0], [.4, .4, .4], { round: 18 })
  // A shell of slag that has burst into pieces and still holds together, more or less.
  const slag = rock(0x3a3338, 0x4c4348); f.keep(() => { const g = 2.39996; const n = [13, 13, 7][f.far]; for (let k = 0; k < n; k++) { const y = 1 - (k + .5) / n * 2, r = Math.sqrt(1 - y * y), a = k * g, q = .19 + (k % 3) * .03 + (n < 9 ? .04 : 0); f.at([cos(a) * r * .4, y * .4, sin(a) * r * .4], [a, Math.asin(y), 0], () => f.rock(slag, [0, 0, 0], [.055, q, q * .94], k + 31, { rough: .2, fine: 0, turn: [0, 0, k] })) } })
  f.middle(() => { for (const [a, y, r] of [[.5, .16, .56], [2.4, -.1, .58], [4.1, .28, .54], [5.4, -.24, .56]] as const) f.rock(slag, [cos(a) * r, y, sin(a) * r], [.05, .07, .04], a * 11, { fine: 0 }) })
}, { coarse: 1 })

// ---- steam and wind ------------------------------------------------------------------------------------------------------------------------
const steamvent = thing('steamvent', f => {
  const crust = rock(0x6d6460, 0x8b8078), n = [18, 11, 7][f.far], crack = lamp(0xa04c26); f.mark('cap', [0, .55, 0])
  wrap(f, crust, [[1, -.05], [.92, .1], [.78, .2], [.66, .33], [.54, .42], [.44, .46], [.4, .44]].map(([r, y], j) => Array.from({ length: n }, (_, k): Vec => { const a = k / n * PI * 2, q = r * (j > 3 ? 1 : 1 + (sin(k * 2.1 + j * .9) + sin(k * 1.27 - j * 1.4)) * .05); return [cos(a) * q * .95, y + (j > 3 ? 0 : sin(k * 1.7 + j * 2.3) * .025), sin(a) * q * .92] })))
  f.middle(() => { for (const [x, z, r, k] of [[.8, .35, .17, 1], [-.72, -.5, .2, 2], [-.6, .62, .15, 3], [.5, -.74, .14, 4]] as const) f.rock(rock(0x5f5754, 0x7c726c), [x, r * .45, z], [r, r * .85, r * .9], k * 13, { rough: .24, fine: 0 }) })
  // Somebody has set a collar into it, with a throat of hot stone behind.
  f.turned(pig, [0, .4, 0], [[.49, 0], [.5, .05], [.46, .07], [.45, .14], [.38, .14], [.36, .02]], { round: 16 }); f.fine(() => f.around(8, .475, ([x, , z]) => f.ball(steel, [x, .47, z], [.026, .02, .026], { round: 5 }))); f.turned(ember(0x7c3a20), [0, .45, 0], [[.38, 0], [0, .02]], { round: 12 })
  f.middle(() => { for (let k = 0; k < 6; k++) { const a = k * 1.05 + .35, w = (r: number, d: number, y: number): Vec => [cos(a + d) * r * .95, y, sin(a + d) * r * .92]; stick(f, crack, [w(.5, 0, .44), w(.64, .08, .36), w(.76, -.05, .24), w(.9, .05, .14)], [.01, .02, .018, .003], 4) } })
  // A pipe with a dial, which nobody has read for a long time.
  f.middle(() => { f.bent(brass, [[.05, .47, .42], [.08, .5, .56], [.1, .64, .6]], .028, { round: 6 }); f.at([.1, .7, .61], [.35, .35, 0], () => { f.rod(brass, [-.02, 0, 0], .085, .085, .045, { round: 12, turn: AHEAD }); f.rod(plain(0xcfc7b2), [.02, 0, 0], .068, .068, .01, { round: 12, turn: AHEAD }); f.block(red, [.034, .02, .012], [.006, .055, .012], { edge: 0, turn: [0, 0, -.5] }) }) })
  f.mark('steam', [.6, .3, .45]); f.mark('steam2', [-.55, .3, -.4])
})
const cap = thing('steamvent:cap', f => {
  f.turned(iron(0x54575e, 0x666a72), [0, 0, 0], [[.3, -.02], [.43, -.02], [.445, .03], [.42, .06], [.36, .08], [.22, .13], [.1, .15], [.09, .2], [0, .2]], { round: 18 }); f.fine(() => { f.around(10, .4, ([x, , z]) => f.ball(steel, [x, .07, z], [.026, .02, .026], { round: 5 })); f.around(4, .24, ([x, , z], yaw) => f.at([x, .115, z], [yaw, -.3, 0], () => f.block(pig, [0, 0, 0], [.3, .03, .05], { edge: .2 }))) })
  f.rod(steel, [0, .18, 0], .03, .03, .14, { round: 7 }); f.keep(() => { f.hoop(red, [0, .31, 0], .2, .028, { round: 16 }); for (let k = 0; k < 3; k++) f.block(red, [0, .31, 0], [.39, .026, .04], { edge: 0, turn: [k * PI / 3, 0, 0] }); f.ball(red, [0, .32, 0], [.05, .035, .05], { round: 8 }) })
}, { coarse: 1 })
const windvane = thing('windvane', f => {
  f.mark('arrow', [0, 2.4, 0]); const grey = rock(0x7f786d, 0x99917f)
  f.rock(grey, [0, .06, 0], [.4, .24, .38], 5, { rough: .16 }); f.middle(() => { for (const [a, r, q] of [[.3, .42, .2], [1.5, .45, .17], [2.7, .42, .21], [3.9, .46, .18], [5.2, .43, .19]] as const) f.rock(grey, [cos(a) * r, .06, sin(a) * r], [q, q * .78, q * .9], a * 17, { rough: .2, fine: 0 }) }); f.ball(moss, [.12, .25, .2], [.16, .05, .13], { round: 8 })
  f.turned(timber, [0, .1, 0], [[.085, 0], [.075, .6], [.06, 1.9], [.055, 2.14], [0, 2.14]], { round: 9 }); f.keep(() => { for (const y of [.38, 1.55]) band(f, pig, [0, y, 0], y < 1 ? .08 : .066, .07, { round: 9 }) }); f.rod(steel, [0, 2.2, 0], .022, .018, .2, { round: 6 })
  // Four arms, so that one knows from where. The one to the north is gilded.
  f.keep(() => { for (let k = 0; k < 4; k++) f.at([0, 1.9, 0], [k * PI / 2, 0, 0], () => { f.pipe(pig, [.04, 0, 0], .02, .016, .46, 6); f.at([.56, 0, 0], () => f.gem(k ? pig : brass, [-.06, 0, 0], .05, .17, { sides: 4, foot: .3, tip: .5, turn: AHEAD })) }) }); f.ball(brass, [0, 1.9, 0], [.075, .075, .075], { round: 9 })
  f.middle(() => { for (let k = 0; k < 4; k++) f.at([0, 1.9, 0], [k * PI / 2, 0, 0], () => f.bent(pig, [[.05, -.18, 0], [.16, -.13, 0], [.24, -.02, 0]], .013, { round: 5 })) }); f.fine(() => { f.bent(hemp, [[.07, 1.2, .03], [-.02, 1.16, .08], [-.08, 1.12, 0], [0, 1.08, -.08], [.08, 1.04, 0], [.0, 1.0, .08]], .014, { round: 5 }) })
})
const arrow = thing('windvane:arrow', f => {
  const plate = metal(0x9c7a40, 0xb8925a), cloth_ = plain(0x8a4638, 0x9c5a46); f.ball(brass, [0, .02, 0], [.07, .085, .07], { round: 9 }); f.pipe(pig, [-.92, .05, 0], .026, .026, 1.4, 7)
  // A head and feathers that can be read from above as well as from the side.
  f.keep(() => { f.plate(plate, [.44, .05, 0], [[0, .16], [.33, 0], [0, -.16], [.07, 0]], .035, { edge: .3 }); f.plate(plate, [.44, .05, 0], [[0, .2], [.33, 0], [0, -.2], [.07, 0]], .035, { edge: .3, turn: SIDE }) })
  f.keep(() => { const fin: Point2[] = [[-.02, .02], [-.14, .19], [-.44, .23], [-.33, .02]]; for (let k = 0; k < 4; k++) f.at([-.55, .05, 0], [0, 0, k * PI / 2], () => f.plate(k % 2 ? plate : cloth_, [0, 0, 0], fin, .02, { edge: .2 })) })
  // Behind it flies a strip of cloth, split at its end.
  f.keep(() => { const row = (x: number, y: number, z: number, w: number): Vec[] => [[x, y + w * .3, z - w], [x, y, z], [x, y - w * .3, z + w]]; f.sheet(cloth_, [row(-.9, .06, 0, .035), row(-1.02, .1, .02, .07), row(-1.16, .02, -.03, .075), row(-1.3, .07, .02, .07)], .012) })
  f.middle(() => { f.at([.12, .1, 0], () => { f.bent(plate, [[-.1, 0, 0], [-.06, .1, 0], [.03, .13, 0], [.08, .06, 0]], [.018, .03, .03, .012], { round: 6, flat: .6 }); f.horn(plate, [[-.02, .12, 0], [-.1, .2, 0], [-.18, .19, 0]], .026, { round: 5 }) }) })
}, { coarse: 1 })
/** Two banners behind the place where somebody ought to stand. */
const banners = thing('standard-silk', f => {
  const blue = cloth(0x3f516e, 0x51658a); f.both(side => f.at([-.66, 0, .66], [side ? -.06 : .06, 0, 0], () => {
    f.middle(() => { for (const [x, z, r] of [[.1, .06, .1], [-.09, .08, .09], [.02, -.11, .1]] as const) f.rock(rock(0x77706a), [x, .02, z], [r, r * .7, r], x * 40 + 21, { fine: 0 }) }); f.turned(worn, [0, -.04, 0], [[.036, 0], [.034, 1.1], [.028, 2.0]], { round: 8 }); f.keep(() => { f.gem(steel, [0, 1.98, 0], .055, .26, { sides: 4, foot: .3, tip: .6, wide: .5 }); f.ball(brass, [0, 1.96, 0], [.05, .035, .05], { round: 7 }) })
    f.keep(() => { f.rod(dusk, [.035, 1.78, -.5], .02, .02, .56, { round: 6, turn: SIDE }); f.ball(brass, [.035, 1.78, -.51], [.034, .034, .034], { round: 6 }) }); f.middle(() => f.hoop(hemp, [.015, 1.78, 0], .036, .014, { round: 7, turn: [0, .8, 0] }))
    f.keep(() => f.drape(blue, [.045, 1.77, -.24], .44, 1.02, { folds: 2, deep: .02, tails: 2, sag: .05 }));
    // The sign on it: a drawn crossbow.
    f.keep(() => f.at([.082, 1.36, -.24], () => { f.bent(gold, [[-.005, -.05, .15], [.012, .03, .1], [.016, .07, 0], [.012, .03, -.1], [-.005, -.05, -.15]], .016, { round: 4, flat: .5 }); f.block(gold, [.008, -.03, 0], [.014, .3, .028], { edge: 0 }); f.at([.008, .1, 0], [PI / 2, 0, 0], () => f.plate(gold, [0, 0, 0], [[-.04, 0], [0, .075], [.04, 0]], .014, { edge: .2 })) }))
    f.fine(() => { f.block(gold, [.052, 1.72, -.24], [.02, .035, .44], { edge: 0 }); for (const z of [-.51, .03]) { f.bent(hemp, [[.035, 1.76, z], [.05, 1.6, z]], .008, { round: 4 }); f.turned(gold, [.05, 1.47, z], [[.026, 0], [.018, .1], [.024, .125], [0, .14]], { round: 6 }) } })
  }))
})

// ---- a horn and an egg --------------------------------------------------------------------------------------------------------------------
const echohorn = thing('echohorn', f => {
  const ivory = bone(0x9a886b, 0xc6b795), tip = plain(0x54443a, 0x6b584a), knots: Vec[] = [[-.92, 1.0, 0], [-.7, .8, 0], [-.36, .665, 0], [.08, .66, 0], [.52, .86, 0], [.88, 1.17, 0], [1.14, 1.5, 0]], many = [26, 13, 8][f.far], round = [12, 9, 6][f.far], line = curve(knots, many)
  const thick = (u: number) => .034 + .29 * u ** 1.7 + (u > .88 ? .1 * ((u - .88) / .12) ** 2 : 0), cut = Math.round(many * .28), spot = (u: number) => { const i = Math.min(many - 1, Math.floor(u * many)), t = u * many - i, a = line[i], b = line[i + 1]; return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0] as Vec, lean: Math.atan2(b[1] - a[1], b[0] - a[0]) } }
  // It has grown in rings, like the horn of a ram.
  const ringed = (u: number, a: number) => thick(u) * (f.far ? 1 : 1 + .045 * sin(u * 26 * PI) * (.45 + .55 * cos(a)) * Math.min(1, (1 - u) * 6)); hose(f, tip, line.slice(0, cut + 1), round, ringed, 0, cut / many); hose(f, ivory, line.slice(cut), round, ringed, cut / many, 1)
  const mouth = spot(1), look: Vec = [0, mouth.lean - PI / 2, 0]; f.turned(matt(0x3f322a, 0x57463a), mouth.p, [[.42, .004], [.31, -.1], [.2, -.3], [0, -.5]], { round, turn: look }); f.keep(() => f.hoop(brass, mouth.p, .418, .03, { round: 16, turn: look }))
  f.keep(() => { for (const [u, w] of [[.28, .05], [.56, .06], [.8, .07]] as const) { const { p, lean } = spot(u); f.turned(brass, p, [[thick(u) * .97, -w], [thick(u) + .024, -w * .8], [thick(u) + .03, w * .8], [thick(u) * 1.05, w]], { round: 12, crease: 9, turn: [0, lean - PI / 2, 0] }) } }); f.middle(() => f.rod(brass, [-.92, 1.0, 0], .05, .034, .07, { round: 9, turn: [0, 2.35 - PI / 2, 0] }))
  // It lies in two forks on a sledge, tied down, for it has to be moved where the mountains answer best.
  for (const x of [-.42, .5]) { f.both(() => f.bent(timber, [[x + .001, -.02, .58], [x + .001, .92, -.34]], .05, { round: 7 })); f.middle(() => f.hoop(hemp, [x, .575, 0], .085, .03, { round: 7, turn: AHEAD })); f.middle(() => f.hoop(leather(0x5f4634), [x, x < 0 ? .69 : .845, 0], x < 0 ? .1 : .215, .02, { round: 9, turn: AHEAD, tall: 2.4 })) }
  f.both(() => { f.bent(dusk, [[-.8, .1, .52], [-.62, .05, .52], [.62, .05, .52], [.84, .09, .52], [.95, .22, .52]], [.045, .055, .055, .05, .035], { round: 6 }); f.middle(() => { for (const x of [-.42, .5]) f.ball(pig, [x, .11, .53], [.06, .05, .05], { round: 7 }) }) }); f.middle(() => { for (const x of [-.6, .02, .7]) across(f, timber, [x, .1, 0], [.09, .05, 1.06], .1) })
  // Feathers on a cord below the mouth, and a flat stone for whoever blows it.
  f.keep(() => { for (const [k, z] of [-.1, 0, .1].entries()) { const y = .98 - (k === 1 ? .05 : 0); f.bent(hemp, [[1.16, 1.17, z * .8], [1.17, y, z]], .009, { round: 4 }); f.plate(plain(k === 1 ? 0xb9b09c : 0x7c4a3c, k === 1 ? 0x8a7f6d : 0x9a5f49), [1.17, y, z], [[0, 0], [.035, -.06], [.03, -.17], [0, -.24], [-.03, -.17], [-.035, -.06]], .008, { edge: 0, turn: [PI / 2, 0, 0] }) } }); f.middle(() => f.rock(rock(0x7a7267), [-1.0, .03, 0], [.24, .1, .3], 77, { rough: .12, fine: 0 }))
})
/** A nest of burnt branches in which it never gets cold. */
const bigegg = thing('bigegg', f => {
  const soot = matt(0x2f2723, 0x4a3b31), looks = [wood(0x46372d), wood(0x5f4a39), dusk, wood(0x382d27)], rnd = chance(481); f.turned(soot, [0, -.02, 0], [[.72, 0], [.78, .1], [.74, .26], [.64, .36], [.54, .35], [.36, .24], [0, .19]], { round: 14 }); f.mark('egg', [0, .22, 0])
  const many = [36, 20, 11][f.far]; for (let k = 0; k < many; k++) { const a = k * 2.39996, h = (k % 7) / 6, r = .8 - h * h * .15 + rnd() * .05, long = .74 + rnd() * .4; f.at([cos(a) * r, .04 + h * .36, sin(a) * r], [PI / 2 + a + (rnd() - .5) * .5, (rnd() - .5) * .3, 0], () => f.keep(() => { const thick = .034 + rnd() * .03; f.bent(looks[k % 4], f.far > 1 ? [[-long / 2, 0, -.06], [long / 2, 0, -.06]] : [[-long / 2, .0, -.1], [0, .02 + rnd() * .03, .03], [long / 2, 0, -.1]], f.far > 1 ? thick : [thick, thick, thick * .45], { round: f.far ? 3 : 5 }) })) }
  // Embers all around the egg, and ends that still glow.
  for (let k = 0; k < (f.far ? 5 : 11); k++) { const a = k * 2.39996 + .4, r = .34 + (k % 4) * .055; f.rock(k % 3 ? glow : coal, [cos(a) * r, .26 + (k % 3) * .02, sin(a) * r], [.085, .06, .075], k + 51, { rough: .25, fine: 0 }) }
  f.middle(() => { for (const [a, h] of [[.6, .5], [2.2, .44], [3.7, .52], [5.1, .46]] as const) f.bent(glow, [[cos(a) * .72, h - .05, sin(a) * .72], [cos(a) * .82, h + .04, sin(a) * .82]], [.03, .006], { round: 5 }) })
  // It has left some feathers here.
  f.keep(() => { for (const [k, a] of [.2, 1.35, 2.75, 4.3, 5.55].entries()) { const c = cos(a), d = sin(a), h = .3 + (k % 3) * .07; f.at([c * .7, .33, d * .7], [a + PI / 2, 0, .42 + (k % 2) * .2], () => { f.plate(plain(0x86402f, 0xb57c42), [0, 0, 0], [[.012, 0], [.05, .1], [.075, h * .6], [.055, h * .86], [0, h + .06], [-.06, h * .86], [-.075, h * .6], [-.05, .1], [-.012, 0]], .014, { edge: 0 }); f.fine(() => f.bent(plain(0xc4a06a), [[0, -.03, .01], [0, h * .5, .014], [0, h, .01]], [.011, .009, .003], { round: 4 })) }) } }); f.mark('glow', [0, .4, 0])
})
const egg = thing('bigegg:egg', f => {
  const n = [12, 8, 6][f.far], round = [20, 13, 9][f.far], at = (t: number): Point2 => { const a = t * PI, c = -cos(a); return [.38 * sin(a), .4 + c * (c < 0 ? .4 : .56)] }, wide = (y: number) => .38 * Math.sqrt(Math.max(0, 1 - ((y - .4) / (y < .4 ? .4 : .56)) ** 2)), on = (a: number, y: number, out = .004): Vec => { const r = wide(y) + out; return [cos(a) * r, y, sin(a) * r] }
  f.turned(scale(0x96502f, 0xd8ac62), [0, 0, 0], Array.from({ length: n + 1 }, (_, k) => at(k / n)), { round, crease: 9 })
  // Feathers of gold grow up along it, and between them it is nearly bright enough to see what is inside.
  const veins = lamp(0xbd7434); f.keep(() => { for (let k = 0; k < 7; k++) { const a = k / 7 * PI * 2, h = .5 + (k % 3) * .06; stick(f, gold, plainest<Vec>(f, [on(a, .06), on(a + .16, .1 + h * .38), on(a + .05, .1 + h * .72), on(a + .24, .1 + h)]), plainest(f, [.014, .024, .017, .002]), 5) } })
  f.middle(() => stick(f, veins, Array.from({ length: 13 }, (_, k) => on(k / 12 * PI * 2, .66 + (k % 2) * .075)), .01, 4)); f.fine(() => { for (let k = 0; k < 5; k++) { const a = k * 1.257 + .3; stick(f, veins, [on(a, .735), on(a + .1, .8), on(a - .05, .86)], [.008, .008, .002], 4) } })
}, { coarse: 1 })
export const WONDER_THINGS: Record<string, Model> = {
  bell, 'bell:bell': swinging, lever, 'lever:arm': arm, windlass, 'windlass:drum': drum, portcullis, 'portcullis:gate': gate, sluice, 'sluice:gate': paddle, ladle, 'ladle:pot': pot,
  bale, log, lograck, boulder, kegs, chest, 'chest:lid': lid, 'chest:hoard': hoard, minecart, 'minecart:ore': ore, 'minecart:rail': rail,
  brazier, 'brazier:flame': flame, cauldron, 'cauldron:brew': brew, prism, 'prism:gem': crystal, lectern, 'lectern:tome': tome, runestone, 'runestone:rune': rune, core, 'core:orb': orb,
  ...WONDER_BEASTS, steamvent, 'steamvent:cap': cap, windvane, 'windvane:arrow': arrow, 'standard-silk': banners, echohorn, bigegg, 'bigegg:egg': egg,
}
