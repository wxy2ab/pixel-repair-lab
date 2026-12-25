// What a whole figure consists of, and the parts that everybody who walks on two legs has in common.
import { CLOTH, Forge, METAL, paint, TEAM, type Paint, type Vec } from './forge'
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
/** Somebody in armour without a head: `w` for how broad, the rest for how heavy each part is. */
export function suit(f: Forge, build: Biped, { plate, under, trim, lamp }: Suit, { w = 1, boot = 1, pad = 1, chest = 1, fist = 1, colors = true }: { w?: number; boot?: number; pad?: number; chest?: number; fist?: number; colors?: boolean } = {}) {
  const { thigh, shin, arm, fore, shoulder: [sx, sy, sz], ankle } = lengths(build)
  f.on(HIPS).block(under, [0, 0, 0], [.2 * w, .17, .28 * w], { edge: .25 }).block(plate, [.075 * w, -.05, 0], [.1 * w, .16, .13 * w], { taper: [1, 1.4], edge: .2 }).block(trim, [0, .085, 0], [.225 * w, .05, .31 * w], { edge: .2 })
    .middle(() => f.both(() => f.block(plate, [-.01, -.04, .15 * w], [.17 * w, .17, .05 * w], { edge: .25, taper: [1.1, 1], turn: [0, 0, -.12] })))
  f.both(s => {
    f.on(LEG[s]).bent(under, [[0, .02, 0], [.012, -thigh * .5, 0], [0, -thigh, 0]], [.1 * w, .09 * w, .068 * w]).block(plate, [.03 * w, -thigh * .46, .012 * w], [.118 * w, thigh * .58, .16 * w], { taper: [1.12, 1.15], edge: .22 })
    f.on(SHIN[s]).bent(under, [[0, 0, 0], [-.016, -shin * .35, 0], [0, -shin, 0]], [.068 * w, .073 * w, .052 * w])
      .block(plate, [.026 * w, -shin * .54, 0], [.135 * w * boot, shin * .72, .142 * w * boot], { taper: [1.15, 1.08], edge: .22 }).block(trim, [.055 * w, -.01, 0], [.06 * w, .12, .105 * w], { edge: .32, taper: [.8, .8] })
    f.on(FOOT[s]).block(plate, [.05 * w, -ankle * .5 + .01, 0], [.29 * w * boot, ankle * 1.08, .135 * w * boot], { taper: [.62, .82], lean: [-.045 * w, 0], edge: .2 }).middle(() => f.block(trim, [.05 * w, -ankle + .012, 0], [.305 * w * boot, .028, .145 * w * boot], { edge: .3 }))
  })
  f.on(CHEST).block(under, [0, .1, 0], [.2 * w, .24, .27 * w], { taper: [1.15, 1.2], edge: .25 }).block(plate, [.012, .31, 0], [.27 * w * chest, .27, .4 * w * chest], { taper: [.8, .9], edge: .2 })
    .block(plate, [.055 * w, .15, 0], [.16 * w * chest, .13, .25 * w * chest], { taper: [1.15, 1.25], edge: .25 }).block(under, [0, .46, 0], [.15 * w, .08, .17 * w], { edge: .3 })
    .middle(() => f.block(lamp, [.142 * w * chest, .32, 0], [.02, .045, .085 * w], { edge: .3 }))
  f.both(s => {
    f.on(ARM[s]).bent(under, [[0, .02, 0], [.012, -arm * .5, 0], [0, -arm, 0]], [.075 * w, .068 * w, .057 * w])
    if (pad > 0) f.on(ARM[s]).ball(plate, [0, .015, -.012 * w], [.115 * w * pad, .125 * w * pad, .112 * w * pad], { round: 10, from: .3 }).ball(colors ? team(0xffffff, .55) : plate, [0, .03, -.018 * w], [.12 * w * pad, .128 * w * pad, .118 * w * pad], { round: 10, from: .62 })
    f.on(HAND[s]).bent(under, [[0, 0, 0], [.01, -fore * .4, 0], [0, -fore * .86, 0]], [.058 * w, .062 * w, .044 * w]).block(plate, [.008 * w, -fore * .48, 0], [.128 * w, fore * .56, .124 * w], { taper: [1.12, 1.1], edge: .24 }).block(trim, [0, -fore * .97, 0], [.075 * w * fist, .1 * w * fist, .085 * w * fist], { edge: .3 })
  })
  void sx; void sy; void sz
}
/** A robe: a skirt around the hips, and a strip of cloth on every thigh so that it opens when somebody walks. */
export function robe(f: Forge, build: Biped, look: Paint, hem: Paint, { w = 1, long = .72 }: { w?: number; long?: number } = {}) {
  const { thigh, shin } = lengths(build)
  f.on(HIPS).turned(look, [0, 0, 0], [[.2 * w, -.16], [.165 * w, .02], [.15 * w, .12]], { round: 12, wide: 1.25 })
  f.both(s => {
    f.on(LEG[s]).block(look, [.055 * w, -thigh * .5, .015], [.05, thigh * 1.05, .21 * w], { taper: [1, .82], edge: .3 }).block(look, [-.075 * w, -thigh * .5, .02], [.05, thigh * 1.05, .23 * w], { taper: [1, .8], edge: .3 }).block(look, [-.01, -thigh * .5, .1 * w], [.17 * w, thigh * 1.02, .04], { taper: [.8, 1], edge: .3 })
    f.on(SHIN[s]).block(look, [-.1 * w, -shin * long * .5, .01], [.045, shin * long, .25 * w], { taper: [1, .95], edge: .3 }).block(hem, [-.103 * w, -shin * long, .01], [.055, .05, .262 * w], { edge: .3 })
  })
}
/** A cloak that hangs from the shoulders and swings with every step. */
export function cape(f: Forge, look: Paint, hem: Paint, { wide = .46, long = .95 }: { wide?: number; long?: number } = {}) {
  f.on(PACK).at([0, 0, 0], [0, .12, 0], () => { f.block(look, [-.02, .1 - long / 2, 0], [.03, long, wide], { taper: [1, .7], edge: .3 }); f.middle(() => f.block(hem, [-.02, .1 - long, 0], [.036, .06, wide * 1.02], { edge: .3 })) })
}
/** Flat strip of light that follows an outline, on both sides. */
export const steel = paint(0x8d98a8, METAL, .62), dark = paint(0x333b49, METAL, .45), black = paint(0x1b2029, METAL, .5)
export { HEAD }
