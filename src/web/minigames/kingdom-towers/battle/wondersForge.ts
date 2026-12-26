// Small things that only the wonders of the maps need: a frog in a helmet that is much too large for it, a root that arches out of the
// road, a slab of ice, a tuft of burning straw, and the leaf of a bridge that can be drawn up.
import { type Smith, bark, dark, hide, ice, lamp, matt, plain, skin, steel, thatch, wood } from '../art/stuff'
import { thing } from '../scene/cast'

const GREEN = skin(0x7d8a4a), PALE = skin(0xd6cc9c), WART = skin(0x65713a)
/** What is left of a soldier who has been turned into one: his helmet slides over its eyes. */
export const FROG = thing('frog', f => {
  f.ball(GREEN, [-.04, .2, 0], [.27, .17, .21], { round: 12 }); f.ball(PALE, [.06, .15, 0], [.2, .13, .18], { round: 10 }); f.ball(GREEN, [.17, .25, 0], [.16, .095, .18], { round: 12 }); f.ball(PALE, [.2, .215, 0], [.14, .05, .16], { round: 10 })
  f.both(() => {
    f.ball(GREEN, [.16, .345, .1], [.07, .07, .062], { round: 8 }); f.ball(lamp(0xe8c25a), [.2, .36, .118], [.042, .046, .042], { round: 8 }); f.ball(matt(0x17130d), [.232, .362, .128], [.016, .032, .02], { round: 6 })
    f.bent(GREEN, [[-.12, .16, .15], [.0, .2, .32], [-.26, .08, .33], [-.08, .035, .36]], [.08, .072, .046, .03], { round: 7 }); f.ball(GREEN, [.0, .02, .385], [.1, .018, .06], { round: 7 })
    f.bent(GREEN, [[.1, .16, .13], [.2, .1, .22], [.21, .02, .2]], [.05, .036, .03], { round: 6 }); f.ball(GREEN, [.25, .016, .21], [.062, .015, .045], { round: 6 }); f.fine(() => { for (const [x, y, z] of [[-.16, .33, .06], [-.05, .36, .1], [-.22, .27, .12]] as const) f.ball(WART, [x, y, z], [.026, .018, .026], { round: 5 }) })
  })
  f.at([.04, .36, .02], [.1, .3, -.34], () => { f.turned(steel, [0, 0, 0], [[.2, -.02], [.19, .02], [.165, .1], [.1, .165], [0, .19]], { round: 12 }); f.hoop(hide, [0, .0, 0], .19, .018, { round: 12 }); f.block(steel, [.18, .02, 0], [.03, .1, .035], { edge: .3 }) })
}, { coarse: 1, fine: 2 })
const arch = (f: Smith, side: number, seed: number) => {
  f.bent(bark, [[-.62, -.14, 0], [-.5, .24, .05 * side], [-.12, .58, -.04], [.3, .5, .06 * side], [.56, .12, -.02], [.62, -.16, 0]], [.15, .135, .115, .1, .08, .055], { round: 7 })
  f.fine(() => { for (let k = 0; k < 5; k++) { const x = -.42 + k * .2, y = [.32, .5, .58, .52, .3][k], z = (k % 2 ? 1 : -1) * side; f.bent(bark, [[x, y, z * .05], [x + .06, y + .08 + .03 * ((k + seed) % 3), z * .17], [x + .14, y - .02, z * .28]], [.034, .022, .008], { round: 5 }) } })
}
/** A root that has come out of the ground and gone back into it. */
export const ROOT = thing('root arch', f => { f.sorts([0, 1, 2], () => arch(f, 1, 0)); f.sorts([3, 4], () => arch(f, -1, 1)); f.ball(plain(0x6d7440), [-.12, .6, 0], [.17, .05, .1], { round: 7 }); f.ball(plain(0x7d8048), [.3, .53, .02], [.11, .04, .08], { round: 6 }) }, { coarse: 1 })
export const COCONUT = thing('coconut', f => { f.ball(matt(0x6b4a2e), [0, 0, 0], [.17, .155, .155], { round: 9 }); f.tufts(plain(0x8a6844), [-.12, .04, 0], .05, 6, .1); f.fine(() => { for (const [y, z] of [[.045, .04], [.045, -.04], [-.03, 0]] as const) f.ball(matt(0x2a1c12), [.158, y, z], [.02, .024, .022], { round: 5 }) }) }, { coarse: 1 })
/** What is left of a pier when its planks have gone: a pile with a splintered head and a bit of rope. */
export const POST = thing('broken pile', f => {
  for (const k of [0, 1, 2]) f.sorts(k ? [k, k + 2] : [0], () => { const h = .78 + k * .1; f.turned(wood(0x6a5238), [0, -.35, 0], [[.15, 0], [.15, h * .5], [.135, h]], { round: 8 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + k, up = .08 + ((i * 7 + k * 3) % 5) * .045; f.block(wood(i % 2 ? 0x8a6c48 : 0x755a3c), [Math.cos(a) * .085, h - .35 + up * .5 - .02, Math.sin(a) * .085], [.07, up + .06, .05], { edge: .2 }) } })
  f.hoop(plain(0xa88f64), [0, .2, 0], .155, .022, { round: 10 }); f.fine(() => f.hoop(plain(0x9a8258), [0, .245, 0], .152, .02, { round: 10 }))
}, { coarse: 1 })
/** Half a drawbridge, lying ahead of its hinge: planks on two beams, bound with iron. */
export const LEAF = thing('bridge leaf', f => {
  for (const z of [-1.05, 0, 1.05]) f.block(wood(0x5d4630), [1.6, -.13, z], [3.2, .16, .2], { edge: .15 }); for (let k = 0; k < 8; k++) f.block(wood([0x86684a, 0x7a5c3e, 0x917250][k % 3]), [.2 + k * .4, .01, ((k * 3) % 4 - 1.5) * .03], [.385, .1, 2.9], { edge: .12 })
  for (const x of [.72, 2.62]) { f.block(dark, [x, .075, 0], [.17, .035, 2.94], { edge: .3 }); f.fine(() => { for (const z of [-1.2, -.6, 0, .6, 1.2]) f.ball(dark, [x, .1, z], [.05, .035, .05], { round: 6 }) }) } f.both(() => { f.hoop(steel, [2.9, .12, 1.2], .13, .03, { round: 9 }); f.block(dark, [0, -.08, .85], [.26, .24, .5], { edge: .3 }) })
}, { coarse: 1 })
export const SLAB = thing('slab of ice', f => { for (let k = 0; k < 3; k++) f.sorts(k ? [k, k + 2] : [0], () => f.rock(ice(0xb4d4e4, 0xf0f8fc), [0, 0, 0], [.5 - k * .05, .1, .36 + k * .06], 21 + k * 5, { rough: .24 })) }, { coarse: 1 })
/** The moon the dials call up: a pale ball with its seas and craters on the side it shows. */
export const MOON = thing('moon', f => {
  f.ball(matt(0xd2d6de), [0, 0, 0], [1, 1, 1], { round: 30 }); const sea = matt(0x949bb0), rim = matt(0xe6e8ec), pit = matt(0xa6acba)
  for (const [yaw, up, r] of [[-.32, .42, .34], [.02, .5, .26], [-.42, .06, .3], [-.1, .14, .24], [-.5, -.26, .26], [.42, .3, .2], [.2, .24, .18], [2.8, .1, .4], [3.6, -.2, .3]] as const) f.at([0, 0, 0], [yaw, up, 0], () => f.ball(sea, [1.004 - r * r * .52, 0, 0], [r * r * .54, r, r * 1.1], { round: 16 }))
  for (const [yaw, up, r] of [[.3, -.42, .11], [.62, -.1, .08], [.1, -.2, .065], [-.16, -.52, .08], [.5, .66, .07], [-.72, .52, .06], [.78, .3, .06], [.34, -.02, .05], [-.02, -.75, .06], [2.2, .4, .1], [4.2, .1, .1]] as const) f.at([0, 0, 0], [yaw, up, 0], () => { f.ball(rim, [.99, 0, 0], [.026, r * 1.45, r * 1.45], { round: 12 }); f.ball(pit, [1.004, 0, 0], [.018, r, r], { round: 12 }) })
}, { coarse: 1 })
export const STRAW = thing('burning straw', f => { f.ball(thatch(0xb88a48), [0, 0, 0], [.2, .13, .16], { round: 7 }); f.tufts(plain(0xc89a50), [0, 0, 0], .1, 9, .2) }, { coarse: 1 })
