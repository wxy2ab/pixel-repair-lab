// What a whole figure consists of, and the parts that everybody who walks on two legs has in common.
import { CLOTH, dyed, type Forge, METAL, paint, TEAM, type Paint, type Vec } from './forge'
import { ARM, CHEST, FOOT, HAND, HEAD, HIPS, LEG, PACK, SHIN, type Biped, type Rig } from './moves'

/** How somebody goes: into a beam of light, to pieces, into sparkling light, or down in a puddle. */
export type Leaving = 'beam' | 'pieces' | 'light' | 'melt'
export interface Model {
  rig: Rig
  build(f: Forge): void
  /** Where shots leave it: a bone and a spot on it, for the first and the second weapon. */
  muzzle?: readonly (readonly [bone: number, at: Vec])[]
  /** The edge that draws a trail through the air: a bone, the near and the far end. One for each hand. */
  edge?: readonly (readonly [bone: number, from: Vec, to: Vec])[]
  /** Middle of the shield, and half its width and height. */
  shield?: readonly [bone: number, at: Vec, wide: number, tall: number]
  leaving: Leaving
}
export interface Suit { plate: Paint; under: Paint; trim: Paint; lamp: Paint }
export const team = (shade = 0xffffff, gloss = .5) => paint(shade, TEAM, gloss), cloth = (shade = 0xffffff) => paint(shade, CLOTH, .1)

export const lengths = (b: Biped) => ({ thigh: b.thigh ?? .48, shin: b.shin ?? .46, arm: b.arm ?? .3, fore: b.fore ?? .37, shoulder: b.shoulder ?? [-.01, .4, .24] as Vec, wide: b.wide ?? .13, ankle: b.ankle ?? .09 })
/** A hand that is closed around something: knuckles at the far end, the thumb ahead, the fingers turned in. `y` is where its middle is on the forearm. */
export const fistOf = (f: Forge, look: Paint, y: number, w = 1) => {
  f.block(look, [0, y, .006 * w], [.086 * w, .092 * w, .05 * w], { edge: .24 })
  f.fine(() => { for (let k = 0; k < 4; k++) f.block(look, [(-.033 + k * .022) * w, y - (.05 - Math.abs(k - 1.4) * .004) * w, -.014 * w], [.0195 * w, .034 * w, .072 * w], { edge: 0 }); f.block(look, [.05 * w, y + .004 * w, -.022 * w], [.026 * w, .066 * w, .032 * w], { edge: 0, turn: [0, .35, 0] }) })
}
/** A bag with a flap, `turn` says where it looks. */
export const pouch = (f: Forge, look: Paint, [x, y, z]: Vec, [w, h, d]: Vec, turn = 0) => f.at([x, y, z], [turn, 0, 0], () => f.block(look, [0, 0, 0], [w, h, d], { edge: .2 }).fine(() => f.block(look, [0, h * .32, d * .07], [w * 1.08, h * .4, d * 1.02], { edge: 0 })))
/** Somebody in armour without a head: `w` for how broad, the rest for how heavy each part is. */
export function suit(f: Forge, build: Biped, { plate, under, trim, lamp }: Suit, { w = 1, boot = 1, pad = 1, chest = 1, fist = 1, colors = true }: { w?: number; boot?: number; pad?: number; chest?: number; fist?: number; colors?: boolean } = {}) {
  const { thigh, shin, arm, fore, ankle } = lengths(build), tint = dyed(plate)
  // Around the hips a belt, an apron in front and a plate on either side.
  f.on(HIPS).block(under, [0, 0, 0], [.205 * w, .19, .29 * w], { edge: .25 }).block(dyed(trim), [0, .085, 0], [.235 * w, .056, .32 * w], { edge: .3 }).block(plate, [.088 * w, -.05, 0], [.07 * w, .18, .12 * w], { taper: [1, 1.5], edge: .22 })
    .middle(() => f.block(plate, [-.09 * w, -.035, 0], [.06 * w, .15, .2 * w], { taper: [1, 1.2], edge: .2 }).both(() => f.block(plate, [-.005, -.045, .158 * w], [.17 * w, .19, .045 * w], { edge: .25, taper: [1.12, 1], turn: [0, 0, -.13] })))
    .fine(() => f.block(steel, [.122 * w, .085, 0], [.02, .05, .07 * w], { edge: 0 }).both(() => f.block(trim, [.06 * w, .062, .163 * w], [.075 * w, .085, .045], { edge: .2 })))
  f.both(s => {
    // Thighs and shins are covered on both sides, with a cap over the knee.
    f.on(LEG[s]).bent(under, [[0, .03, 0], [.012, -thigh * .5, 0], [0, -thigh - .01, 0]], [.104 * w, .096 * w, .073 * w], { round: 8, open: true }).block(plate, [.052 * w, -thigh * .45, .012 * w], [.132 * w, thigh * .6, .184 * w], { taper: [1.1, 1.14], edge: .2 })
      .fine(() => f.rod(trim, [.006, -thigh * .84, 0], .083 * w, .087 * w, .034, { round: 8, open: true }))
    f.on(SHIN[s]).bent(under, [[0, .01, 0], [-.016, -shin * .35, 0], [0, -shin, 0]], [.074 * w, .076 * w, .054 * w], { round: 7, open: true })
      .block(plate, [.032 * w, -shin * .56, 0], [.118 * w * boot, shin * .66, .148 * w * boot], { taper: [1.2, 1.12], edge: .2 }).block(tint, [.068 * w, .0, 0], [.07 * w * boot, .16, .128 * w * boot], { edge: .26, taper: [.62, .78], lean: [-.012, 0] })
      .middle(() => f.block(plate, [-.066 * w, -shin * .42, 0], [.074 * w * boot, shin * .5, .126 * w * boot], { taper: [1.1, 1.12], edge: .22 }))
    f.on(FOOT[s]).block(plate, [-.012 * w, -ankle * .36, 0], [.172 * w * boot, ankle * 1.06, .142 * w * boot], { taper: [.82, .88], edge: .2 }).block(plate, [.112 * w, -ankle * .52, 0], [.15 * w * boot, ankle * .74, .156 * w * boot], { taper: [.6, .84], lean: [-.02 * w, 0], edge: .22 }).middle(() => f.block(trim, [.046 * w, -ankle + .013, 0], [.292 * w * boot, .026, .15 * w * boot], { edge: 0 }))
  })
  // A breastplate in two halves over a belly of narrow plates, and a collar that keeps the neck safe.
  f.on(CHEST).block(under, [0, .11, 0], [.2 * w, .26, .27 * w], { taper: [1.15, 1.2], edge: .25 }).both(() => f.block(plate, [.014 * w, .325, .101 * w * chest], [.268 * w * chest, .25, .194 * w * chest], { taper: [.72, .84], lean: [-.018, -.012], edge: .15 }))
    .block(plate, [.052 * w, .172, 0], [.165 * w * chest, .078, .27 * w * chest], { taper: [1.06, 1.1], edge: .2 }).block(plate, [.045 * w, .092, 0], [.15 * w * chest, .068, .236 * w * chest], { taper: [1.06, 1.08], edge: .2 })
    .block(under, [0, .46, 0], [.15 * w, .08, .17 * w], { edge: .3 }).turned(tint, [-.004, .43, 0], [[.112 * w, 0], [.142 * w, .055], [.128 * w, .078], [.1 * w, .05]], { round: 10, wide: 1.12 })
    .middle(() => f.block(lamp, [.146 * w * chest, .33, 0], [.014, .1, .032 * w], { edge: 0 }))
    .fine(() => f.both(() => f.bent(trim, [[.15 * w, .22, .1 * w * chest], [.142 * w, .36, .102 * w * chest], [.06 * w, .462, .108 * w * chest], [-.07 * w, .455, .108 * w * chest], [-.128 * w, .33, .1 * w * chest]], .021, { round: 4, flat: .42, open: true })))
  f.both(s => {
    f.on(ARM[s]).bent(under, [[0, .02, 0], [.012, -arm * .5, 0], [0, -arm - .01, 0]], [.078 * w, .072 * w, .06 * w], { round: 7, open: true })
    if (pad > 0) f.block(plate, [.002, -arm * .58, .03 * w], [.13 * w, arm * .36, .088 * w], { taper: [1.06, 1.05], edge: .22 }).turned(plate, [0, -.112 * w * pad, -.008 * w], [[.098 * w * pad, 0], [.112 * w * pad, .075 * w * pad]], { round: 11 }).ball(tint, [0, .012, -.012 * w], [.122 * w * pad, .13 * w * pad, .119 * w * pad], { round: 11, from: .4 }).ball(colors ? team(0xffffff, .55) : plate, [0, .034, -.018 * w], [.125 * w * pad, .13 * w * pad, .122 * w * pad], { round: 11, from: .62 })
    f.on(HAND[s]).bent(under, [[0, .01, 0], [.01, -fore * .4, 0], [0, -fore * .88, 0]], [.062 * w, .064 * w, .044 * w], { round: 7, open: true }).block(plate, [.006 * w, -fore * .47, .004 * w], [.13 * w, fore * .54, .13 * w], { taper: [1.16, 1.12], edge: .2 }).block(trim, [-.03 * w, -.002, .012 * w], [.075 * w, .1, .096 * w], { edge: .28, taper: [.75, .8] })
      .fine(() => f.block(plate, [.004 * w, -fore * .42, .068 * w], [.05 * w, fore * .34, .03 * w], { edge: .3, taper: [.8, 1] }).rod(trim, [.002, -fore * .83, 0], .056 * w, .06 * w, .034, { round: 7, open: true }))
    fistOf(f, trim, -fore * .97, w * fist)
  })
}
/** A hood that is open towards the face. */
export const hood = (f: Forge, look: Paint, spot: Vec, r: number, { tall = 1.2, back = .92, from = .36, wide = .95 }: { tall?: number; back?: number; from?: number; wide?: number } = {}) => f.ball(look, spot, [r, r * tall, r * wide], { round: 12, from, turn: [0, back, 0] })
/** A robe: a pleated skirt around the hips, and a wide pleated leg below it on either side, so that it opens when somebody walks. */
export function robe(f: Forge, build: Biped, look: Paint, hem: Paint, { w = 1, long = .72 }: { w?: number; /** How far down the shins it reaches. */ long?: number } = {}) {
  const { thigh, shin } = lengths(build)
  f.on(HIPS).gown(look, [0, 0, 0], [[.23 * w, -.27], [.196 * w, -.12], [.148 * w, .08]], { folds: 9, deep: .017, wide: 1.26 })
  f.both(s => {
    f.on(LEG[s]).gown(look, [-.012 * w, 0, .014 * w], [[.152 * w, -thigh * 1.03], [.13 * w, -thigh * .45], [.11 * w, -.08], [.05 * w, .05]], { folds: 7, deep: .015, hem: long > 0 ? undefined : hem })
    if (long > 0) f.on(SHIN[s]).gown(look, [-.014 * w, 0, .014 * w], [[.17 * w, -shin * long], [.142 * w, -shin * long * .45], [.112 * w, .05]], { folds: 7, deep: .018, hem })
  })
}
/** A cloak that hangs from the shoulders in folds and swings with every step. */
export function cape(f: Forge, look: Paint, hem: Paint, { wide = .46, long = .95, out = .05 }: { wide?: number; long?: number; /** How far it keeps from the back. */ out?: number } = {}) {
  f.on(PACK).at([-out, .13, 0], [0, -.05 - out, 0], () => f.hanging(look, [0, 0, 0], wide * .82, long, { folds: 5, flare: 1.42, deep: .026, bow: .07, hem }))
}
/** Flat strip of light that follows an outline, on both sides. */
export const steel = paint(0x8d98a8, METAL, .62), dark = paint(0x333b49, METAL, .45), black = paint(0x1b2029, METAL, .5)
export { HEAD }
