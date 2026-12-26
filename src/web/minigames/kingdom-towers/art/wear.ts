// The wardrobe: bodies, heads, hair, armour, cloaks and everything somebody can hold in his hands. A figure is put together from these
// in a few lines, so that no two kinds of soldiers look alike and all of them move with the same skeleton.
import { ARM, type Build, CHEST, FOOT, HAND, HEAD, HIPS, JAW, LEG, lengths, OFF, PACK, PROP, SHIN, TAIL } from './moves'
import { bone, cloth, gem, iron, lamp, leather, metal, type Paint, plain, type Point2, pole, polished, shade, type Smith, type Vec } from './smith'
export * from './smith'

const PI = Math.PI, AHEAD: Vec = [0, -PI / 2, 0]
/** Colours that turn up everywhere. */
export const STEEL = 0x9aa3ad, DARK_STEEL = 0x596069, BRASS = 0xc09040, GOLD = 0xe0ac3e, COPPER = 0xb0683c, LEATHER = 0x6d4a2f, DARK_LEATHER = 0x40302a, OAK = 0x8a6238, DARK_OAK = 0x54391f, IVORY = 0xe6dcc0, LINEN = 0xd8c9a6, INK = 0x1c1a22, SOOT = 0x2c2a30, PALE = 0xe8b48c, TAN = 0xc98a5e, GOBLIN = 0x7f8a52, ORC = 0x6c7452, TROLL = 0x7a7f74, DEAD = 0xa9a68c, BONE = 0xd9cfae
export const steel = metal(STEEL), dark = metal(DARK_STEEL), brass = metal(BRASS), gold = polished(GOLD), copper = metal(COPPER), rust = iron(0x7a5440), hide = leather(LEATHER), black = leather(DARK_LEATHER), oak = pole(OAK), ebony = pole(DARK_OAK), ivory = bone(IVORY)

export class Tailor {
  readonly l: ReturnType<typeof lengths>
  /** `girth` makes everything rounder. */
  constructor(readonly f: Smith, readonly b: Build, readonly girth = 1) { this.l = lengths(b) }
  on(bone_: number, work: (f: Smith) => void) { this.f.on(bone_); work(this.f); return this }
  /** Something for the right side and the same for the left one. */
  pair(bones: readonly [number, number], work: (f: Smith, side: 0 | 1) => void) { this.f.both(side => { this.f.on(bones[side]); work(this.f, side) }); return this }
  /** A round limb that hangs down from its joint. */
  limb(look: Paint, long: number, r0: number, r1: number, belly = .12, round = 9) { this.f.turned(look, [0, 0, 0], [[0, -long - r1 * .85], [r1 * .74, -long - r1 * .5], [r1, -long], [(r0 + r1) / 2 * (1 + belly), -long * .42], [r0, -.004], [r0 * .74, r0 * .55], [0, r0 * .82]], { round, crease: 1.2 }); return this }

  // ---- bodies --------------------------------------------------------------------------------------------
  arms(look: Paint, { r = .056, hand = look, fore = look, long = 1, bare }: { r?: number; hand?: Paint; fore?: Paint; long?: number; bare?: boolean } = {}) {
    const { l, girth: g } = this
    this.pair(ARM, () => this.limb(look, l.arm, r * 1.08 * g, r * .92 * g, .1))
    return this.pair(HAND, f => { this.limb(fore, l.fore * .9, r * .94 * g, r * .74 * g, bare ? .16 : .06); f.block(hand, [.008, -l.fore, 0], [r * 1.5 * long, r * 1.5, r * 1.7], { edge: .3 }); f.fine(() => { for (let k = -1; k <= 1; k++) f.ball(hand, [r * .62 * long, -l.fore - r * .5, k * r * .55], [r * .36, r * .5, r * .3], { round: 6 }); f.ball(hand, [r * .55, -l.fore + r * .35, -r * .8], [r * .5, r * .3, r * .3], { round: 6 }) }) })
  }
  legs(look: Paint, { r = .076, shin = look, foot = black, big = 1 }: { r?: number; shin?: Paint; foot?: Paint; big?: number } = {}) {
    const { l, girth: g } = this
    this.pair(LEG, () => this.limb(look, l.thigh, r * 1.08 * g, r * .84 * g, .08))
    this.pair(SHIN, () => this.limb(shin, l.shin, r * .86 * g, r * .64 * g, .2))
    return this.pair(FOOT, f => { const h = l.ankle, w = r * 1.2 * big; f.block(foot, [w * .42, -h * .52, 0], [w * 2.3, h * .95, w * 1.18], { edge: .3, taper: [.74, .84], lean: [-w * .2, 0] }); f.ball(foot, [w * 1.32, -h * .55, 0], [w * .52, h * .46, w * .62], { round: 8 }) })
  }
  boots(look: Paint, trim?: Paint, { r = .064, tall = .62, big = 1 }: { r?: number; tall?: number; big?: number } = {}) {
    const { l, girth: g } = this, h = l.shin * tall
    this.pair(SHIN, f => { f.turned(look, [0, -l.shin, 0], [[r * g * .92, -.02], [r * g * 1.02, h * .4], [r * g * 1.24, h], [r * g * 1.0, h + .012]], { round: 10 }); if (trim) f.hoop(trim, [0, -l.shin + h, 0], r * g * 1.18, .014, { round: 10 }) })
    return this.pair(FOOT, f => { const a = l.ankle, w = .092 * big; f.block(look, [w * .42, -a * .5, 0], [w * 2.35, a * .98, w * 1.2], { edge: .3, taper: [.72, .84], lean: [-w * .2, 0] }); f.ball(look, [w * 1.36, -a * .52, 0], [w * .52, a * .48, w * .64], { round: 8 }) })
  }
  /** Hips and chest. `fat` pushes the belly out ahead. */
  torso(look: Paint, { low = look, fat = 0, broad = 1, deep = 1, neck }: { low?: Paint; fat?: number; broad?: number; deep?: number; neck?: Paint } = {}) {
    const { l, girth: g } = this, s = l.shoulder[1], w = l.shoulder[2], z = 1.32 * broad, r = w * .72 * g * deep
    this.on(HIPS, f => f.ball(low, [0, .01, 0], [r * .92, .1 * g, r * .92 * z], { round: 11 }))
    this.on(CHEST, f => { f.turned(look, [0, 0, 0], [[r * .7, -l.waist * .95], [r * .9, -l.waist * .4], [r * .95, s * .2], [r * 1.05, s * .62], [r * .92, s * .96], [r * .52, s * 1.14], [0, s * 1.2]], { round: 12, wide: z, crease: 1.2 }); if (fat) f.ball(look, [r * .42, s * .16, 0], [r * (.8 + fat), s * .56, r * z * (.86 + fat * .4)], { round: 12 }); f.turned(neck ?? look, [l.neck[0] - .01, l.neck[1] - .07, 0], [[.062 * g, -.03], [.05 * g, .06], [.05 * g, .1]], { round: 8 }) })
    return this
  }
  /** Muscles on a bare chest. */
  brawn(look: Paint) { const { l } = this, r = l.shoulder[2] * .72 * this.girth; return this.pair([CHEST, CHEST], f => { f.ball(look, [r * .74, l.shoulder[1] * .72, r * .52], [r * .42, r * .42, r * .56], { round: 8 }); f.middle(() => f.ball(look, [r * .82, l.shoulder[1] * .22, r * .3], [r * .22, r * .3, r * .28], { round: 6 })) }) }

  // ---- heads ---------------------------------------------------------------------------------------------
  head(look: Paint, [x, y, z]: Vec = [.158, .176, .152], at: Vec = [.015, .165, 0]) { return this.on(HEAD, f => { f.ball(look, at, [x, y, z], { round: 13 }); f.ball(look, [at[0] + x * .34, at[1] - y * .52, 0], [x * .66, y * .46, z * .72], { round: 10 }) }) }
  eyes(look: Paint, { at = [.15, .19, .06], r = .024, brow, mean = .35, white }: { at?: Vec; r?: number; brow?: Paint; mean?: number; white?: Paint } = {}) {
    return this.pair([HEAD, HEAD], f => { if (white) f.ball(white, [at[0] - r * .55, at[1], at[2]], [r * 1.25, r * 1.35, r * 1.4], { round: 7 }); f.ball(look, at, [r * .9, r * 1.1, r * .9], { round: 6 }); if (brow) f.block(brow, [at[0] + r * .3, at[1] + r * 1.9, at[2]], [r * 1.4, r * .8, r * 3], { edge: .2, turn: [0, 0, mean] }) })
  }
  nose(look: Paint, long = .05, thick = .03, y = .15) { return this.on(HEAD, f => f.ball(look, [.16 + long * .3, y, 0], [long, thick * 1.1, thick], { round: 7, turn: [0, -.25, 0] })) }
  mouth(look: Paint, teeth?: Paint, { wide = .07, y = .09, x = .13, many = 5, tusk = 0 }: { wide?: number; y?: number; x?: number; many?: number; tusk?: number } = {}) {
    this.on(JAW, f => { f.ball(look, [x * .82, y - .022, 0], [.075, .042, wide * 1.25], { round: 9, to: .8 }); if (teeth) f.middle(() => { for (let k = 0; k < many; k++) { const a = (k / (many - 1) - .5) * 1.9; f.horn(teeth, [[x + Math.cos(a) * .012 - .012, y - .012, Math.sin(a) * wide], [x + Math.cos(a) * .016, y + .02, Math.sin(a) * wide]], .011, { round: 4 }) } }) })
    if (tusk) this.pair([JAW, JAW], f => f.horn(teeth ?? ivory, [[x * .92, y - .02, wide * .75], [x * 1.05, y + tusk * .35, wide * 1.05], [x * 1.0, y + tusk, wide * 1.12]], .022))
    return this
  }
  ears(look: Paint, kind: 'round' | 'point' | 'long' | 'droop' | 'fur' = 'round', size = 1) {
    return this.pair([HEAD, HEAD], f => {
      if (kind === 'round') f.ball(look, [0, .165, .152], [.028 * size, .046 * size, .022], { round: 6 })
      else if (kind === 'fur') f.gem(look, [-.01, .29, .085], .055 * size, .13 * size, { sides: 4, tip: .75, foot: 0, turn: [0, .1, .25], wide: .6 })
      else { const [y, x, z] = kind === 'long' ? [.27, -.09, .4] : kind === 'droop' ? [.05, -.06, .3] : [.24, -.05, .25]; f.horn(look, [[.01, .165, .135], [x * .4, (y + .18) / 2 + .015, .135 + (z - .135) * size * .5], [x * size, y, .135 + (z - .135) * size]], .056 * size, { flat: .38 }) }
    })
  }
  goblin(look: Paint, { ears = 1, eye = lamp(0xf0c040), nose = 1 }: { ears?: number; eye?: Paint; nose?: number } = {}) {
    this.on(HEAD, f => { f.ball(look, [.0, .155, 0], [.165, .135, .172], { round: 13 }); f.ball(look, [.05, .1, 0], [.13, .085, .13], { round: 10 }); f.horn(look, [[.12, .165, 0], [.12 + .09 * nose, .145, 0], [.12 + .15 * nose, .1, 0]], .042, { round: 7 }); f.fine(() => { f.ball(look, [-.08, .27, .05], [.02, .016, .02], { round: 5 }); f.ball(look, [.03, .285, -.07], [.016, .014, .016], { round: 5 }) }) })
    return this.ears(look, 'long', ears).eyes(eye, { at: [.135, .185, .072], r: .026, brow: look, mean: .45, white: plain(0x2c2418) }).mouth(look, ivory, { wide: .08, y: .07, x: .12 })
  }
  orc(look: Paint, { eye = lamp(0xd84020), tusk = .085 }: { eye?: Paint; tusk?: number } = {}) {
    this.on(HEAD, f => { f.ball(look, [.0, .15, 0], [.15, .15, .145], { round: 12 }); f.block(look, [.075, .205, 0], [.14, .06, .22], { edge: .4, turn: [0, -.2, 0] }); f.ball(look, [.145, .14, 0], [.04, .034, .05], { round: 7 }) })
    this.on(JAW, f => f.ball(look, [.065, .06, 0], [.12, .07, .125], { round: 10 }))
    return this.ears(look, 'point', .9).eyes(eye, { at: [.135, .178, .058], r: .019 }).mouth(look, ivory, { wide: .075, y: .065, x: .135, many: 4, tusk })
  }
  human(look: Paint, { eye = plain(0x1c1612), brow, beard, jaw = true }: { eye?: Paint; brow?: Paint; beard?: Paint; jaw?: boolean } = {}) {
    this.head(look); if (jaw) this.on(JAW, f => f.ball(look, [.055, .055, 0], [.095, .055, .092], { round: 9 }))
    this.nose(look, .04, .025).ears(look).eyes(eye, { r: .02, at: [.152, .185, .056], brow, mean: .1 })
    return beard ? this.beard(beard) : this
  }
  skull(look: Paint = bone(BONE), { eye = lamp(0x8fd0ff), jaw = true }: { eye?: Paint; jaw?: boolean } = {}) {
    this.on(HEAD, f => { f.ball(look, [-.01, .19, 0], [.155, .15, .145], { round: 13 }); f.block(look, [.085, .105, 0], [.11, .09, .14], { edge: .3, taper: [1.1, 1.25] }); f.block(plain(INK), [.142, .115, 0], [.02, .035, .03], { edge: 0, taper: [1, .3] }) })
    this.pair([HEAD, HEAD], f => { f.ball(plain(INK), [.112, .175, .06], [.045, .042, .042], { round: 8 }); f.ball(eye, [.142, .175, .06], [.016, .018, .018], { round: 6 }) })
    if (jaw) this.on(JAW, f => { f.block(look, [.07, .04, 0], [.13, .045, .125], { edge: .3 }); f.fine(() => { for (let k = -2; k <= 2; k++) f.block(ivory, [.135, .07, k * .024], [.016, .026, .018], { edge: .2 }) }) })
    return this
  }
  hair(look: Paint, kind: 'short' | 'long' | 'mohawk' | 'topknot' | 'bun' | 'braid' | 'wild' | 'ring' | 'tail') {
    return this.on(HEAD, f => {
      const cap = (from: number, by = 1) => f.ball(look, [-.012, .172, 0], [.174 * by, .19 * by, .168 * by], { round: 13, from, turn: [0, .42, 0] })
      if (kind === 'mohawk') { for (let k = 0; k < 7; k++) { const a = .5 + k * .33, c = Math.cos(a), s = Math.sin(a); f.blade(look, [c * .14, .17 + s * .16, 0], [c * .3 - .03, .17 + s * .33, 0], .05, .3); f.blade(look, [c * .14, .17 + s * .16, .02], [c * .26 - .05, .17 + s * .3, .02], .05, .3) } return }
      if (kind === 'ring') { f.hoop(look, [-.02, .15, 0], .15, .038, { round: 12, from: .2, to: .8, tall: 1.5 }); return }
      cap(kind === 'short' ? .56 : .5)
      if (kind === 'long') { f.ball(look, [-.085, .07, 0], [.095, .19, .15], { round: 11 }); f.middle(() => { for (let k = -2; k <= 2; k++) f.blade(look, [-.1, .08, k * .055], [-.13, -.16, k * .07], .035, .4) }) }
      else if (kind === 'topknot') { f.ball(look, [-.03, .37, 0], [.05, .055, .05], { round: 8 }); f.hoop(leather(0x7a2f24), [-.03, .335, 0], .035, .014, { round: 8 }) }
      else if (kind === 'bun') f.ball(look, [-.17, .23, 0], [.065, .065, .065], { round: 8 })
      else if (kind === 'braid') for (let k = 0; k < 5; k++) f.ball(look, [-.15 - k * .012, .1 - k * .065, 0], [.042 - k * .004, .042, .042 - k * .004], { round: 7 })
      else if (kind === 'tail') f.horn(look, [[-.14, .24, 0], [-.27, .2, 0], [-.3, .03, 0], [-.26, -.12, 0]], .055)
      else if (kind === 'wild') f.tufts(look, [-.03, .27, 0], .1, 11, .13, { droop: .15, wide: 1, turn: [0, .3, 0] })
    })
  }
  beard(look: Paint, long = .16, wide = .1) { return this.on(JAW, f => { f.ball(look, [.075, .05, 0], [.085, .06, wide], { round: 9 }); f.horn(look, [[.1, .05, 0], [.12, -.01 - long * .3, 0], [.09, -long, 0]], wide * .9, { round: 8, flat: .62 }) }) }

  // ---- on the head -------------------------------------------------------------------------------------
  helmet(look: Paint, kind: 'cap' | 'kettle' | 'nasal' | 'great' | 'barbute' | 'horned' | 'spiked' | 'winged' | 'crested' | 'lamellar' | 'morion' | 'pot', trim: Paint = brass, plume?: Paint) {
    return this.on(HEAD, f => {
      const c: Vec = [.0, .175, 0], cap = (from: number, by = 1, tilt = 0) => f.ball(look, c, [.186 * by, .198 * by, .182 * by], { round: 14, from, turn: [0, tilt, 0] }), rim = (y: number, r = .186) => f.hoop(trim, [0, y, 0], r, .015, { round: 16 }), crest = (paint: Paint) => { for (let k = 0; k < 9; k++) { const a = .75 + k * .24; f.blade(paint, [Math.cos(a) * .18, .175 + Math.sin(a) * .19, 0], [Math.cos(a) * .3 - .05, .175 + Math.sin(a) * .315, (k % 2 - .5) * .03], .055, .5) } }
      if (kind === 'cap') { cap(.52); rim(.185) }
      else if (kind === 'kettle') { cap(.56); f.turned(look, [0, .185, 0], [[.18, .02], [.285, -.03], [.288, -.018], [.18, .05]], { round: 16 }) }
      else if (kind === 'pot') { f.turned(look, [0, .16, 0], [[.19, 0], [.196, .1], [.17, .17], [0, .2]], { round: 14 }); f.hoop(trim, [0, .17, 0], .2, .018, { round: 14 }) }
      else if (kind === 'nasal') { f.turned(look, [0, .17, 0], [[.185, 0], [.185, .06], [.15, .14], [.07, .2], [0, .23]], { round: 14, crease: 1.2 }); rim(.178, .19); f.block(trim, [.185, .15, 0], [.018, .13, .034], { edge: .2 }) }
      else if (kind === 'great') { f.turned(look, [0, .0, 0], [[.17, 0], [.192, .1], [.19, .27], [.165, .33], [0, .35]], { round: 14, wide: .95 }); f.block(plain(INK), [.172, .2, 0], [.045, .02, .2], { edge: 0 }); f.block(trim, [.184, .16, 0], [.022, .28, .026], { edge: .2 }); f.fine(() => { for (let k = 0; k < 6; k++) f.ball(plain(INK), [.18, .08 + (k % 3) * .03, .05 + Math.floor(k / 3) * .03], [.012, .009, .009], { round: 5 }) }) }
      else if (kind === 'barbute') { cap(.42, 1.02); f.both(() => f.block(look, [.075, .08, .118], [.15, .17, .06], { edge: .25, taper: [1, .9] })); f.block(trim, [.19, .23, 0], [.02, .05, .17], { edge: .2 }) }
      else if (kind === 'horned') { cap(.5); rim(.175); f.both(() => f.horn(ivory, [[0, .24, .16], [.02, .27, .28], [.05, .37, .34], [.07, .47, .32]], .046)) }
      else if (kind === 'spiked') { cap(.5); rim(.175); f.horn(look, [[0, .35, 0], [0, .5, 0]], .04); f.fine(() => { for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; f.horn(trim, [[Math.cos(a) * .16, .27, Math.sin(a) * .16], [Math.cos(a) * .24, .32, Math.sin(a) * .24]], .02, { round: 5 }) } }) }
      else if (kind === 'winged') { cap(.5); rim(.178); f.both(() => { for (let k = 0; k < 3; k++) f.blade(trim, [.0, .2 + k * .02, .175], [-.14 - k * .04, .33 + k * .07, .24], .042, .5) }) }
      else if (kind === 'crested') { cap(.47); rim(.16, .19); f.both(() => f.block(look, [.07, .09, .145], [.12, .13, .03], { edge: .25 })); crest(plume ?? cloth(0x9a2f28)) }
      else if (kind === 'lamellar') { f.turned(look, [0, .16, 0], [[.2, 0], [.19, .07], [.15, .15], [.06, .21], [.03, .26], [0, .27]], { round: 14 }); f.turned(trim, [-.02, .02, 0], [[.225, -.02], [.21, .06], [.195, .14]], { round: 14 }); f.horn(plume ?? cloth(0xa03a2a), [[0, .42, 0], [-.02, .52, 0], [-.12, .56, 0], [-.2, .48, 0]], .035) }
      else if (kind === 'morion') { cap(.5); f.plate(look, [0, .2, 0], [[-.3, .03], [-.16, -.02], [.16, -.02], [.3, .05], [.2, .035], [-.2, .02]], .3, { edge: .3 }); f.plate(look, [0, .24, 0], [[-.18, 0], [.18, 0], [.12, .14], [0, .19], [-.12, .14]], .03) }
      if (plume && kind !== 'crested' && kind !== 'lamellar') f.horn(plume, [[-.02, .36, 0], [-.05, .5, 0], [-.18, .55, 0], [-.3, .42, 0]], .05, { flat: .7 })
    })
  }
  /** Mail that hangs from a helmet's rim over ears and neck. The face stays free. */
  coif(look: Paint, deep = .2) {
    return this.on(HEAD, f => f.middle(() => {
      const many = f.far ? 7 : 13; f.sheet(look, [0, .35, .7, 1].map(v => Array.from({ length: many }, (_, k): Vec => { const a = 1.02 + (PI * 2 - 2.04) * k / (many - 1), r = .174 + .045 * v * v; return [Math.cos(a) * r - .012 * v, .185 - deep * v - (v === 1 && k % 2 ? .022 : 0), Math.sin(a) * r * .98] })), .014)
    }))
  }
  hood(look: Paint, { peak = .1, open = true, mantle = true }: { peak?: number; open?: boolean; mantle?: boolean } = {}) {
    this.on(HEAD, f => { f.ball(look, [-.022, .175, 0], [.198, .212, .192], { round: 14, from: open ? .3 : 0, turn: [0, .75, 0] }); f.horn(look, [[-.09, .32, 0], [-.18, .37 + peak * .3, 0], [-.24 - peak, .32, 0]], .1); f.hoop(look, [.055, .165, 0], .158, .026, { round: 14, turn: [0, -1.22, 0] }) })
    return mantle ? this.on(CHEST, f => f.turned(look, [0, this.l.shoulder[1] * .56, 0], [[this.l.shoulder[2] * 1.32, 0], [this.l.shoulder[2] * 1.12, .09], [.1, .17], [.085, .19]], { round: 14, wide: 1.12 })) : this
  }
  hat(look: Paint, kind: 'wizard' | 'straw' | 'bandana' | 'tricorn' | 'turban' | 'fez' | 'top' | 'feather' | 'cone', trim: Paint = brass) {
    return this.on(HEAD, f => {
      if (kind === 'wizard') { f.turned(look, [0, .25, 0], [[.33, -.01], [.33, .005], [.17, .03], [.13, .14], [.07, .27]], { round: 16 }); f.horn(look, [[0, .5, 0], [-.05, .62, 0], [-.17, .67, 0]], .078); f.hoop(trim, [0, .285, 0], .17, .02, { round: 14 }) }
      else if (kind === 'straw' || kind === 'cone') { f.turned(look, [0, .24, 0], [[.34, -.05], [.345, -.035], [.16, .09], [0, .19]], { round: 18 }) }
      else if (kind === 'bandana') { f.ball(look, [-.008, .18, 0], [.178, .182, .172], { round: 13, from: .56, turn: [0, .12, 0] }); f.blade(look, [-.17, .2, .02], [-.33, .1, .06], .035); f.blade(look, [-.17, .2, -.02], [-.3, .05, -.03], .035) }
      else if (kind === 'tricorn') { f.turned(look, [0, .27, 0], [[.17, 0], [.15, .1], [.1, .14], [0, .15]], { round: 12 }); for (let k = 0; k < 3; k++) f.at([0, .27, 0], [k * PI * 2 / 3 + PI, 0, 0], () => f.plate(look, [.17, .0, 0], [[-.02, -.01], [.12, .02], [.1, .11], [.0, .09]], .3)); f.hoop(trim, [0, .29, 0], .17, .014) }
      else if (kind === 'turban') { for (let k = 0; k < 3; k++) f.hoop(look, [-.01, .24 + k * .05, 0], .15 - k * .035, .055, { round: 14, turn: [k, .12 * (k % 2 ? 1 : -1), 0] }); f.ball(look, [-.01, .35, 0], [.09, .06, .09]); f.gem(trim, [.17, .24, 0], .03, .07, { foot: .5 }) }
      else if (kind === 'fez') { f.rod(look, [0, .28, 0], .13, .1, .16, { round: 12 }); f.horn(trim, [[0, .44, 0], [-.1, .43, .04], [-.13, .32, .05]], .014) }
      else if (kind === 'top') { f.turned(look, [0, .28, 0], [[.25, 0], [.25, .015], [.15, .02], [.14, .2], [.16, .26], [0, .265]], { round: 14 }); f.hoop(trim, [0, .32, 0], .15, .018) }
      else { f.turned(look, [0, .26, 0], [[.27, 0], [.27, .014], [.16, .02], [.14, .1], [0, .13]], { round: 14, turn: [0, .1, .12] }); f.blade(trim, [-.1, .3, .12], [-.38, .42, .16], .055, .5) }
    })
  }
  crown(look: Paint = gold, stone: Paint = gem(0xc03a3a), many = 7) { return this.on(HEAD, f => { f.turned(look, [0, .28, 0], [[.158, 0], [.172, .055], [.16, .055], [.15, 0]], { round: 14 }); f.around(many, .164, ([x, , z], a, k) => { f.horn(look, [[x, .32, z], [x * 1.12, k % 2 ? .4 : .44, z * 1.12]], .026, { round: 5 }); if (k % 2 === 0) f.ball(stone, [Math.cos(a) * .17, .305, Math.sin(a) * .17], [.02, .02, .02], { round: 6 }) }) }) }
  horns(look: Paint, kind: 'ram' | 'bull' | 'demon' | 'antler' | 'nubs' = 'bull', size = 1) {
    return this.pair([HEAD, HEAD], f => {
      const p = (path: Vec[], thick: number) => f.horn(look, path.map(([x, y, z]): Vec => [x * size, .2 + (y - .2) * size, .1 + (z - .1) * size]), thick * size)
      if (kind === 'bull') p([[0, .25, .13], [.02, .3, .28], [.1, .4, .38], [.18, .52, .36]], .055)
      else if (kind === 'ram') p([[-.02, .28, .12], [-.14, .36, .2], [-.22, .24, .28], [-.12, .1, .32], [.04, .12, .34], [.08, .2, .34]], .062)
      else if (kind === 'demon') p([[.04, .29, .09], [-.02, .42, .16], [-.14, .54, .18], [-.27, .58, .14]], .052)
      else if (kind === 'nubs') p([[.05, .3, .08], [.05, .37, .1]], .035)
      else { p([[0, .3, .08], [-.06, .46, .2], [-.02, .64, .3], [.05, .76, .3]], .032); p([[-.05, .44, .18], [.08, .54, .24]], .024); p([[-.03, .58, .27], [-.14, .7, .36]], .022) }
    })
  }
  mask(look: Paint, kind: 'plague' | 'oni' | 'blank' | 'cloth' | 'visor', trim: Paint = brass) {
    return this.on(HEAD, f => {
      if (kind === 'plague') { f.ball(look, [.05, .15, 0], [.125, .15, .135], { round: 11 }); f.horn(look, [[.12, .15, 0], [.26, .12, 0], [.36, .05, 0]], .066); f.both(() => { f.hoop(trim, [.15, .19, .058], .034, .011, { round: 10, turn: [0, -1.3, 0] }); f.ball(lamp(0xd8c070), [.148, .19, .058], [.012, .028, .028], { round: 8 }) }) }
      else if (kind === 'oni') { f.ball(look, [.04, .15, 0], [.135, .16, .145], { round: 12 }); f.both(() => { f.horn(ivory, [[.13, .27, .06], [.17, .36, .08]], .024); f.horn(ivory, [[.16, .08, .045], [.18, .13, .05]], .013); f.ball(lamp(0xf0a030), [.165, .19, .055], [.016, .016, .026], { round: 6 }) }) }
      else if (kind === 'blank') { f.ball(look, [.045, .155, 0], [.13, .165, .135], { round: 12 }); f.both(() => f.block(plain(INK), [.166, .19, .05], [.02, .014, .045], { edge: 0, turn: [0, 0, .2] })) }
      else if (kind === 'visor') { f.block(look, [.15, .17, 0], [.09, .15, .24], { edge: .3, taper: [.7, .9] }); f.block(plain(INK), [.19, .2, 0], [.03, .016, .2], { edge: 0 }) }
      else f.ball(look, [.03, .09, 0], [.145, .09, .145], { round: 12 })
    })
  }

  // ---- on the body -------------------------------------------------------------------------------------
  /** A shirt or coat of mail over the torso with a skirt that ends `long` below the hips. */
  tunic(look: Paint, { long = .17, trim, flare = 1.3, belt, broad = 1, sleeves }: { long?: number; trim?: Paint; flare?: number; belt?: Paint; broad?: number; sleeves?: Paint } = {}) {
    const { l, girth: g } = this, s = l.shoulder[1], w = l.shoulder[2], z = 1.34 * broad, r = w * .76 * g
    this.on(CHEST, f => f.turned(look, [0, 0, 0], [[r * .98, -l.waist * .8], [r * 1.0, s * .15], [r * 1.12, s * .62], [r * .98, s * .98], [r * .5, s * 1.18]], { round: 13, wide: z, crease: 1.2 }))
    if (long > 0) this.on(HIPS, f => { f.turned(look, [0, 0, 0], [[r * flare * 1.02, -long], [r * flare * .98, -long + .01], [r * 1.04, .02], [r * .94, l.waist * .6]], { round: 14, wide: z * .98, crease: 1.2 }); if (trim) f.turned(trim, [0, -long, 0], [[r * flare * 1.05, -.008], [r * flare * 1.05, .028], [r * flare * 1.0, .03]], { round: 14, wide: z * .98 }) })
    if (belt) this.belt(belt, { r: r * 1.06, z })
    if (sleeves) this.pair(ARM, f => f.turned(sleeves, [0, 0, 0], [[.078 * g, -l.arm * .8], [.074 * g, -l.arm * .4], [.07 * g, .01], [.045 * g, .05]], { round: 9 }))
    return this
  }
  belt(look: Paint = black, { r = this.l.shoulder[2] * .8 * this.girth, z = 1.34, buckle = brass, pouch }: { r?: number; z?: number; buckle?: Paint; pouch?: Paint } = {}) {
    return this.on(HIPS, f => { f.turned(look, [0, this.l.waist * .22, 0], [[r, 0], [r * 1.05, .008], [r * 1.05, .05], [r, .058]], { round: 14, wide: z }); f.block(buckle, [r * 1.06, this.l.waist * .22 + .03, 0], [.022, .06, .07], { edge: .25 }); if (pouch) f.middle(() => { f.block(pouch, [r * .2, this.l.waist * .1, r * z * 1.08], [.09, .1, .06], { edge: .28 }); f.block(pouch, [-r * .4, this.l.waist * .1, -r * z * 1.02], [.08, .08, .06], { edge: .28 }) }) })
  }
  strap(look: Paint = hide) { const { l, girth: g } = this, r = l.shoulder[2] * .8 * g; return this.on(CHEST, f => f.hoop(look, [0, l.shoulder[1] * .46, 0], r * 1.14, .02, { round: 14, turn: [0, 0, .78], tall: 1.6 })) }
  /** A breastplate, with a belly of plates below it. */
  cuirass(look: Paint, trim: Paint = brass, { rib = true, back = true }: { rib?: boolean; back?: boolean } = {}) {
    const { l, girth: g } = this, s = l.shoulder[1], w = l.shoulder[2], r = w * .8 * g
    this.on(CHEST, f => { f.turned(look, [0, 0, 0], [[r * .98, -.01], [r * 1.12, s * .32], [r * 1.24, s * .66], [r * 1.06, s * .98], [r * .6, s * 1.16]], { round: 14, wide: 1.3, crease: 1.2 }); f.turned(trim, [0, -.012, 0], [[r * 1.0, 0], [r * 1.06, .014], [r * 1.0, .032]], { round: 14, wide: 1.3 }); f.hoop(trim, [.0, s * 1.12, 0], r * .66, .017, { round: 12 }); if (rib) f.plate(look, [r * 1.12, s * .5, 0], [[-.03, -.12], [.03, -.02], [.035, .06], [-.03, .13]], .03, { edge: .4 }) })
    return back ? this.on(HIPS, f => { for (let k = 0; k < 2; k++) f.turned(look, [0, -.04 - k * .045, 0], [[r * (1.12 + k * .1), 0], [r * (1.02 + k * .08), .06]], { round: 14, wide: 1.3 }) }) : this
  }
  pauldrons(look: Paint, trim?: Paint, kind: 'round' | 'layer' | 'spike' | 'fur' | 'wing' | 'skull' = 'round', size = 1) {
    const { girth: g } = this, r = .098 * size * g
    return this.pair(ARM, f => {
      if (kind === 'fur') { f.ball(look, [0, .015, .01], [r * 1.15, r * .85, r * 1.15], { round: 9 }); f.tufts(look, [0, .01, .012], r, 9, .06, { droop: .7, wide: .9 }); return }
      f.ball(look, [0, .012, .012], [r * 1.08, r, r * 1.08], { round: 12, from: .42, turn: [0, 0, .3] })
      if (trim) f.hoop(trim, [0, -.004, .012], r * 1.06, .013, { round: 12, turn: [0, 0, .3] })
      if (kind === 'layer') for (let k = 1; k < 3; k++) f.turned(look, [0, -.02 - k * .042, .008], [[r * (1.08 - k * .05), 0], [r * (.98 - k * .05), .055]], { round: 11 })
      else if (kind === 'spike') for (let k = -1; k <= 1; k++) f.horn(trim ?? ivory, [[k * r * .55, r * .6, r * .6], [k * r * .85, r * 1.5, r * 1.35]], .027 * size, { round: 6 })
      else if (kind === 'wing') f.plate(trim ?? look, [0, r * .5, r * .7], [[-.08, -.02], [.08, -.02], [.05, .1], [-.02, .17 * size], [-.1, .09]], .03, { turn: [0, 0, .5] })
      else if (kind === 'skull') { f.ball(bone(BONE), [r * .5, r * .55, r * .55], [r * .56, r * .56, r * .5], { round: 9 }); f.both(() => f.ball(plain(INK), [r * .98, r * .6, r * .55], [r * .14, r * .16, r * .14], { round: 5 })) }
    })
  }
  gauntlets(look: Paint, trim?: Paint) { const { l, girth: g } = this; return this.pair(HAND, f => { f.turned(look, [0, 0, 0], [[.052 * g, -l.fore * .92], [.058 * g, -l.fore * .6], [.074 * g, -l.fore * .28], [.062 * g, -l.fore * .26]], { round: 10 }); f.block(look, [.01, -l.fore, 0], [.095 * g, .085 * g, .1 * g], { edge: .3 }); if (trim) f.hoop(trim, [0, -l.fore * .3, 0], .07 * g, .011, { round: 10 }) }) }
  greaves(look: Paint, trim?: Paint) { const { l, girth: g } = this; return this.pair(SHIN, f => { f.turned(look, [.008, -l.shin, 0], [[.058 * g, .03], [.078 * g, l.shin * .55], [.074 * g, l.shin * .9], [.05 * g, l.shin * .94]], { round: 10 }); f.ball(trim ?? look, [.045 * g, 0, 0], [.045, .055, .058], { round: 8 }) }).pair(FOOT, f => f.block(look, [.045, -l.ankle * .42, 0], [.24 * g, l.ankle * .92, .125 * g], { edge: .3, taper: [.66, .8], lean: [-.02, 0] })) }
  /** A robe down to the feet. It hides the legs, so only its hem moves. */
  robe(look: Paint, { trim, long = this.l.hip * .94, flare = 1.65, sash }: { trim?: Paint; long?: number; flare?: number; sash?: Paint } = {}) {
    const { l, girth: g } = this, r = l.shoulder[2] * .8 * g
    this.tunic(look, { long: 0 }); this.on(HIPS, f => { f.turned(look, [0, 0, 0], [[r * flare, -long], [r * flare * .92, -long * .72], [r * 1.12, -long * .28], [r * .94, .05], [r * .86, l.waist]], { round: 15, wide: 1.14, crease: 1.4 }); if (trim) f.turned(trim, [0, -long, 0], [[r * flare * 1.02, -.004], [r * flare * 1.0, .05], [r * flare * .96, .052]], { round: 15, wide: 1.14 }); f.middle(() => f.plate(trim ?? look, [r * 1.16, -long * .5, 0], [[r * .48, -long * .46], [-.02, long * .46], [-.05, long * .46], [r * .4, -long * .46]], .085)) })
    return sash ? this.belt(sash, { buckle: trim ?? sash }) : this
  }
  sleeves(look: Paint, trim?: Paint, wide = 1) { const { l } = this; this.pair(ARM, () => this.limb(look, l.arm, .07 * wide, .062 * wide)); return this.pair(HAND, f => { f.turned(look, [0, 0, 0], [[.1 * wide, -l.fore * .82], [.078 * wide, -l.fore * .45], [.06 * wide, 0], [.03, .04]], { round: 10 }); if (trim) f.hoop(trim, [0, -l.fore * .8, 0], .098 * wide, .013, { round: 10 }) }) }
  loincloth(look: Paint, belt_: Paint = hide) { const { l, girth: g } = this, r = l.shoulder[2] * .74 * g; this.belt(belt_, { r, buckle: ivory }); return this.on(HIPS, f => { f.drape(look, [r * 1.04, .02, 0], .17, l.hip * .56, { folds: 2, tails: 2, taper: .8 }); f.drape(look, [-r * 1.02, .02, 0], .2, l.hip * .6, { folds: 2, tails: 2, taper: .8 }) }) }
  tabard(look: Paint, trim?: Paint, sign?: (f: Smith) => void) { const { l, girth: g } = this, r = l.shoulder[2] * .86 * g; this.on(CHEST, f => { f.plate(look, [r * 1.03, .1, 0], [[-.02, -.13], [.02, -.13], [.025, .06], [.0, .13], [-.03, .13]], .2 * g); if (sign) f.at([r * 1.1, .12, 0], () => sign(f)) }); return this.on(HIPS, f => { f.drape(look, [r * 1.1, .04, 0], .19 * g, l.hip * .62, { folds: 2, deep: .02 }); f.drape(look, [-r * 1.05, .04, 0], .22 * g, l.hip * .62, { folds: 2, deep: .02 }); if (trim) f.block(trim, [r * 1.12, .04 - l.hip * .6, 0], [.02, .03, .2 * g], { edge: 0 }) }) }
  /** A cloak in two halves; the lower one swings after the upper one. Give the body `train: [0, -long, 0]`. */
  cape(look: Paint, { wide = .4, long = .36, tails = 0, collar }: { wide?: number; long?: number; tails?: number; collar?: Paint } = {}) {
    this.on(PACK, f => { f.drape(look, [-.012, .02, 0], wide, long + .03, { folds: 3, taper: 1.18, deep: .022 }); if (collar) f.hoop(collar, [.09, .035, 0], .15, .032, { round: 12, from: .14, to: .86, tall: 1.3 }) })
    return this.b.train ? this.on(TAIL, f => f.drape(look, [-.012, .02, 0], wide * 1.18, long, { folds: 3, taper: 1.14, deep: .035, tails })) : this
  }
  scarf(look: Paint) { this.on(CHEST, f => f.hoop(look, [.0, this.l.neck[1] - .02, 0], .082, .04, { round: 12 })); return this.on(PACK, f => { f.drape(look, [.03, .05, .03], .09, .3, { folds: 1, tails: 1 }) }) }
  mane(look: Paint, size = 1) { return this.on(CHEST, f => { f.tufts(look, [-.01, this.l.neck[1] - .06, 0], .12 * size, 13, .13 * size, { droop: .55, wide: .9 }); f.tufts(look, [-.01, this.l.neck[1] - .02, 0], .1 * size, 11, .1 * size, { droop: .3, wide: .9 }) }) }
  fur(look: Paint, long = .09) { const { l, girth: g } = this, r = l.shoulder[2] * .8 * g; return this.on(HIPS, f => { f.turned(look, [0, 0, 0], [[r * 1.3, -.15], [r * 1.05, .03]], { round: 12, wide: 1.3 }); f.tufts(look, [0, -.12, 0], r * 1.3, 13, long, { droop: .9, wide: .9 }) }) }

  // ---- on the back --------------------------------------------------------------------------------------
  quiver(look: Paint = hide, feathers: Paint = cloth(0xd8c8a0)) { return this.on(PACK, f => f.at([-.05, -.08, .02], [0, 0, .5], () => { f.rod(look, [0, -.17, 0], .045, .056, .3, { round: 9 }); f.hoop(brass, [0, .12, 0], .055, .01, { round: 9 }); for (let k = 0; k < 5; k++) { const a = k * 1.3; f.rod(oak, [Math.cos(a) * .026, .1, Math.sin(a) * .026], .006, .006, .13, { round: 4 }); f.block(feathers, [Math.cos(a) * .026, .24, Math.sin(a) * .026], [.03, .06, .008], { edge: 0 }) } })) }
  pack(look: Paint = hide, roll?: Paint) { return this.on(PACK, f => { f.block(look, [-.08, -.12, 0], [.15, .24, .26], { edge: .28, taper: [.85, .9] }); f.block(look, [-.09, -.02, 0], [.17, .07, .27], { edge: .35 }); f.block(brass, [-.17, -.08, 0], [.02, .035, .04], { edge: .2 }); if (roll) f.rod(roll, [-.08, .06, -.17], .055, .055, .34, { turn: [0, 0, PI / 2], round: 9 }) }) }
  barrel(look: Paint, hoop: Paint = iron(0x4a4a50), size = 1) { return this.on(PACK, f => f.at([-.14 * size, -.08, 0], () => { f.turned(look, [0, -.17 * size, 0], [[0, 0], [.105 * size, 0], [.135 * size, .17 * size], [.105 * size, .34 * size], [0, .34 * size]], { round: 12 }); for (const y of [-.1, .1]) f.hoop(hoop, [0, y * size, 0], .128 * size, .012, { round: 12 }) })) }
  /** A pole on the back with something that flies from it. */
  banner(look: Paint, { tall = .9, wide = .3, long = .42, top = brass }: { tall?: number; wide?: number; long?: number; top?: Paint } = {}) { return this.on(PACK, f => { f.rod(oak, [-.05, -.2, 0], .014, .012, tall + .2, { round: 6 }); f.rod(oak, [-.05, tall - .06, -wide * .55], .01, .01, wide * 1.1, { turn: [0, 0, PI / 2], round: 5 }); f.drape(look, [-.05, tall - .06, 0], wide, long, { folds: 2, tails: 2, deep: .03 }); f.gem(top, [-.05, tall, 0], .03, .1, { sides: 6, tip: .6 }) }) }

  // ---- in the hands ------------------------------------------------------------------------------------
  hold(bone_: number, work: (f: Smith) => void) { return this.on(bone_, work) }
  sword(look: Paint = steel, { long = .5, wide = .05, kind = 'straight', guard = brass, on = PROP }: { long?: number; wide?: number; kind?: 'straight' | 'curved' | 'cleaver' | 'katana' | 'wavy' | 'thin' | 'saw' | 'great'; guard?: Paint; on?: number } = {}) {
    return this.on(on, f => {
      const w = wide, l = long; f.mark('base', [.07, 0, 0]).mark('tip', [l + .04, 0, 0]); f.rod(black, [-.1, 0, 0], .017, .017, .15, { round: 7, turn: AHEAD }); f.ball(guard, [-.11, 0, 0], [.024, .024, .024], { round: 7 })
      const edge: Point2[] = kind === 'curved' ? [[.04, -w * .7], [l * .5, -w * 1.0], [l * .85, -w * .1], [l + .05, w * 2.2], [l * .78, w * 1.35], [l * .45, w * .55], [.04, w * .7]] : kind === 'cleaver' ? [[.04, -w * .7], [l * .4, -w * 1.5], [l * .95, -w * 2.1], [l + .03, w * .2], [l * .9, w * .9], [.04, w * .6]] : kind === 'katana' ? [[.04, -w * .45], [l * .6, -w * .42], [l * 1.02, w * .5], [l * .98, w * .85], [l * .55, w * .38], [.04, w * .45]]
        : kind === 'wavy' ? [[.04, -w * .7], [l * .25, -w * 1.0], [l * .45, -w * .5], [l * .65, -w * .9], [l * .85, -w * .3], [l + .04, 0], [l * .8, w * .6], [l * .6, w * .3], [l * .4, w * .95], [l * .2, w * .6], [.04, w * .7]] : kind === 'saw' ? [[.04, -w * .6], ...Array.from({ length: 6 }, (_, k): Point2 => [.08 + k * l * .15, k % 2 ? -w * .7 : -w * 1.25]), [l, -w * .2], [l, w * .8], [.04, w * .8]] : [[.04, -w * .72], [l * .82, -w * .52], [l + .05, 0], [l * .82, w * .52], [.04, w * .72]]
      f.plate(look, [0, 0, 0], edge, kind === 'great' ? .03 : .021, { sharp: true, edge: .3 }); if (kind !== 'katana') f.block(guard, [.045, 0, 0], [.03, w * (kind === 'thin' ? 2.4 : 3.6), .035], { edge: .3 }); else f.rod(guard, [.035, 0, 0], .045, .045, .014, { turn: AHEAD, round: 12 })
      if (kind === 'great' || kind === 'straight') f.fine(() => f.block(blendMetal(look), [l * .42, 0, 0], [l * .7, w * .24, .027], { edge: 0 }))
    })
  }
  dagger(look: Paint = steel, on: number = PROP) { return this.sword(look, { long: .2, wide: .034, on }) }
  axe(look: Paint = steel, { long = .5, size = 1, double = false, shaft = oak, on = PROP, from = -.16 }: { long?: number; size?: number; double?: boolean; shaft?: Paint; on?: number; from?: number } = {}) {
    return this.on(on, f => { f.mark('base', [long * .5, 0, 0]).mark('tip', [long + .03, -.17 * size, 0]); f.pipe(shaft, [from, 0, 0], .018, .016, long - from + .04, 7); f.block(look, [long - .05 * size, 0, 0], [.09 * size, .08 * size, .05 * size], { edge: .25 }); const bit: Point2[] = [[-.045, -.03], [-.12, -.2], [.0, -.245], [.12, -.2], [.045, -.03]]; f.at([long - .05 * size, 0, 0], () => { f.plate(look, [0, 0, 0], bit.map(([x, y]): Point2 => [x * size, y * size]), .026 * size, { sharp: true, edge: .35 }); if (double) f.plate(look, [0, 0, 0], bit.map(([x, y]): Point2 => [x * size, -y * size]), .026 * size, { sharp: true, edge: .35 }); else f.horn(look, [[0, .03 * size, 0], [.0, .15 * size, 0]], .03 * size, { round: 5 }) }); f.hoop(hide, [.0, 0, 0], .02, .008, { turn: AHEAD, round: 7 }) })
  }
  mace(look: Paint = iron(0x5a5f68), { long = .42, size = 1, kind = 'flange', shaft = oak, on = PROP }: { long?: number; size?: number; kind?: 'flange' | 'spike' | 'club' | 'hammer' | 'maul' | 'bone' | 'log'; shaft?: Paint; on?: number } = {}) {
    return this.on(on, f => {
      const s = size; f.mark('base', [long * .5, 0, 0]).mark('tip', [long + .1 * s, 0, 0])
      if (kind === 'club') { f.turned(look, [-.12, 0, 0], [[.022, 0], [.024, .14], [.05 * s, long * .6], [.085 * s, long * .95], [.075 * s, long * 1.12], [0, long * 1.18]], { round: 9, turn: AHEAD }); f.middle(() => { for (let k = 0; k < 6; k++) { const a = k * 2.1; f.horn(iron(0x6a6a70), [[long * (.6 + (k % 3) * .14), Math.cos(a) * .06 * s, Math.sin(a) * .06 * s], [long * (.6 + (k % 3) * .14), Math.cos(a) * .13 * s, Math.sin(a) * .13 * s]], .018 * s, { round: 5 }) } }); return }
      if (kind === 'log') { f.turned(look, [-.3, 0, 0], [[0, 0], [.07 * s, 0], [.075 * s, long * .5], [.09 * s, long + .3], [0, long + .3]], { round: 10, turn: AHEAD }); return }
      if (kind === 'bone') { f.pipe(look, [-.12, 0, 0], .026, .03 * s, long + .1, 8); f.both(() => f.ball(look, [long, 0, .035 * s], [.05 * s, .05 * s, .05 * s], { round: 8 })); return }
      f.pipe(shaft, [-.16, 0, 0], .019, .018, long + .14, 7)
      if (kind === 'flange') { f.at([long, 0, 0], AHEAD, () => f.turned(look, [0, -.07 * s, 0], [[.02, 0], [.045 * s, .03 * s], [.045 * s, .12 * s], [0, .16 * s]], { round: 9 })); for (let k = 0; k < 6; k++) f.at([long, 0, 0], [0, 0, k / 6 * PI * 2], () => f.plate(look, [0, .07 * s, 0], [[-.055 * s, -.03 * s], [.055 * s, -.03 * s], [.03 * s, .04 * s], [-.03 * s, .04 * s]], .016 * s)) }
      else if (kind === 'spike') { f.ball(look, [long, 0, 0], [.075 * s, .075 * s, .075 * s], { round: 11 }); for (let k = 0; k < 9; k++) { const y = 1 - (k + .5) / 4.5, a = k * 2.4, r = Math.sqrt(1 - y * y); f.horn(look, [[long + Math.cos(a) * r * .06 * s, y * .06 * s, Math.sin(a) * r * .06 * s], [long + Math.cos(a) * r * .135 * s, y * .135 * s, Math.sin(a) * r * .135 * s]], .022 * s, { round: 5 }) } }
      else { const big = kind === 'maul' ? 1.5 : 1; f.block(look, [long, 0, 0], [.13 * s * big, .27 * s * big, .13 * s * big], { edge: .16 }); f.middle(() => { f.block(brass, [long, .1 * s * big, 0], [.14 * s * big, .025, .14 * s * big], { edge: .1 }); f.block(brass, [long, -.1 * s * big, 0], [.14 * s * big, .025, .14 * s * big], { edge: .1 }) }) }
    })
  }
  /** Long shafts with something sharp at the end. `back` is how much of it is behind the hand. */
  spear(look: Paint = steel, { long = .85, back = .5, kind = 'leaf', shaft = oak, tassel, size = 1, on = PROP }: { long?: number; back?: number; kind?: 'leaf' | 'pike' | 'halberd' | 'glaive' | 'trident' | 'scythe' | 'hook' | 'lance' | 'partisan'; shaft?: Paint; tassel?: Paint; size?: number; on?: number } = {}) {
    return this.on(on, f => {
      const s = size; f.mark('base', [long * .6, 0, 0]).mark('tip', kind === 'scythe' ? [long - .1 * s, -.46 * s, 0] : [long + (kind === 'lance' ? 0 : .24 * s), 0, 0]); if (kind === 'lance') { f.turned(shaft, [-back, 0, 0], [[.02, 0], [.022, back - .06], [.075 * s, back + .05], [.03 * s, back + long * .75], [0, back + long]], { round: 10, turn: AHEAD }); f.turned(look, [.0, 0, 0], [[.03, -.02], [.1 * s, 0], [.05 * s, .06]], { round: 12, turn: AHEAD }); return }
      f.pipe(shaft, [-back, 0, 0], .016 * s, .015 * s, back + long, 7); f.at([long, 0, 0], () => {
        const p = (outline: readonly Point2[], thick = .022) => f.plate(look, [0, 0, 0], outline.map(([x, y]): Point2 => [x * s, y * s]), thick * s, { sharp: true, edge: .3 })
        if (kind === 'leaf') p([[-.02, -.018], [.05, -.045], [.2, 0], [.05, .045], [-.02, .018]]); else if (kind === 'pike') p([[-.04, -.016], [.02, -.028], [.24, 0], [.02, .028], [-.04, .016]])
        else if (kind === 'partisan') p([[-.02, -.02], [.0, -.1], [.05, -.045], [.24, 0], [.05, .045], [.0, .1], [-.02, .02]]); else if (kind === 'halberd') { p([[.02, -.02], [.06, -.035], [.26, 0], [.06, .035], [.02, .02]]); p([[-.08, -.02], [-.13, -.17], [-.02, -.2], [.06, -.15], [.0, -.02]]); p([[-.08, .02], [-.05, .13], [-.01, .02]]) }
        else if (kind === 'glaive') p([[-.05, -.025], [.1, -.075], [.28, -.03], [.36, .06], [.22, .035], [.08, .03], [-.05, .025]]); else if (kind === 'trident') { p([[.0, -.016], [.26, 0], [.0, .016]]); for (const y of [-1, 1]) f.horn(look, [[-.01, 0, 0], [.03 * s, .085 * y * s, 0], [.12 * s, .1 * y * s, 0], [.22 * s, .075 * y * s, 0]], .018 * s) }
        else if (kind === 'scythe') { f.horn(look, [[-.02, 0, 0], [.05 * s, -.16 * s, 0], [.0, -.34 * s, 0], [-.12 * s, -.48 * s, 0]], .06 * s, { flat: .22 }) } else { p([[.0, -.018], [.18, 0], [.0, .018]]); f.horn(look, [[.0, 0, 0], [.07 * s, -.1 * s, 0], [-.02 * s, -.16 * s, 0], [-.1 * s, -.11 * s, 0]], .022 * s) }
        f.rod(brass, [-.05 * s, 0, 0], .022 * s, .02 * s, .05 * s, { turn: AHEAD, round: 7 })
      }); if (tassel) { f.ball(tassel, [long - .08, 0, 0], [.035, .035, .035], { round: 7 }); f.blade(tassel, [long - .08, 0, .01], [long - .13, -.17, .03], .035); f.blade(tassel, [long - .08, 0, -.01], [long - .1, -.15, -.03], .03) }
    })
  }
  staff(shaft: Paint, head: (f: Smith) => void, { long = .5, back = .66, on = PROP }: { long?: number; back?: number; on?: number } = {}) { return this.on(on, f => { f.mark('base', [long * .55, 0, 0]).mark('tip', [long + .12, 0, 0]).mark('glow', [long + .1, 0, 0]); f.bent(shaft, [[-back, 0, 0], [-back * .4, .012, .004], [0, 0, 0], [long * .55, .01, -.006], [long, 0, 0]], [.018, .019, .018, .018, .022], { round: 7 }); f.at([long, 0, 0], [0, -PI / 2, 0], () => head(f)) }) }
  /** The bow is held in the left hand and stands upright; its string is drawn towards the chest by the arrow. */
  bow(look: Paint = oak, { size = 1, tip = ivory, arrow = true, kind = 'long' }: { size?: number; tip?: Paint; arrow?: boolean; kind?: 'long' | 'recurve' } = {}) {
    this.on(OFF, f => { const s = size, r = kind === 'recurve'; for (const y of [1, -1]) { f.bent(look, [[.02, 0, 0], [.0, .13 * s * y, 0], [-.07 * s, .27 * s * y, 0], [-.15 * s, .38 * s * y, 0], [(r ? -.1 : -.19) * s, .46 * s * y, 0]], [.022, .02, .017, .013, .008], { round: 6 }); f.ball(tip, [(r ? -.1 : -.19) * s, .46 * s * y, 0], [.013, .013, .013], { round: 5 }) } f.block(hide, [.02, 0, 0], [.04, .1, .04], { edge: .3 }); f.rod(plain(0xe8e0cc), [-.18 * s, -.45 * s, 0], .004, .004, .9 * s, { round: 3 }) })
    return arrow ? this.on(PROP, f => { f.mark('muzzle', [.66, 0, 0]); f.pipe(plain(0xc8a070), [-.02, 0, 0], .008, .008, .62, 5); f.plate(steel, [.6, 0, 0], [[0, -.02], [.075, 0], [0, .02]], .016, { sharp: true }); f.both(() => f.block(cloth(0xe8dcc0), [.05, 0, .014], [.09, .006, .03], { edge: 0 })) }) : this
  }
  crossbow(look: Paint = oak, arms_: Paint = dark, size = 1) { return this.on(PROP, f => { const s = size; f.mark('muzzle', [.46 * s, .042 * s, 0]); f.block(look, [.1 * s, 0, 0], [.56 * s, .055 * s, .055 * s], { edge: .2, taper: [1, .9] }); f.block(look, [-.17 * s, -.03 * s, 0], [.13 * s, .1 * s, .045 * s], { edge: .3 }); f.both(() => f.horn(arms_, [[.32 * s, .01, 0], [.33 * s, .02, .16 * s], [.24 * s, .02, .32 * s]], .026 * s)); f.both(() => f.bent(plain(0xe8e0cc), [[.25 * s, .025, .3 * s], [.1 * s, .035, 0]], .005, { round: 3 })); f.pipe(plain(0xc8a070), [.08 * s, .042, 0], .009, .009, .32 * s, 5); f.plate(steel, [.4 * s, .042, 0], [[0, -.018], [.06, 0], [0, .018]], .015, { sharp: true }); f.hoop(arms_, [.37 * s, -.01, 0], .035 * s, .008, { round: 9, turn: [0, 0, PI / 2] }) }) }
  shield(look: Paint, kind: 'round' | 'kite' | 'tower' | 'heater' | 'buckler' | 'hex' | 'spiked' | 'crescent', trim: Paint = brass, { size = 1, sign, on = OFF }: { size?: number; sign?: (f: Smith) => void; on?: number } = {}) {
    return this.on(on, f => {
      const s = size; f.mark('guard', [.08, 0, 0]); const flat = (outline: readonly Point2[], thick: number, paint = look, x = .03) => f.plate(paint, [x, 0, 0], outline.map(([z, y]): Point2 => [z * s, y * s]), thick, { turn: [PI / 2, 0, 0], edge: .4 })
      if (kind === 'round' || kind === 'spiked') { f.turned(look, [0, 0, 0], [[.25 * s, .0], [.255 * s, .012], [.18 * s, .045], [.08 * s, .062], [0, .066]], { round: 18, turn: AHEAD }); f.turned(look, [0, 0, 0], [[0, -.012], [.25 * s, -.004]], { round: 18, turn: AHEAD }); f.hoop(trim, [.006, 0, 0], .25 * s, .017, { round: 18, turn: AHEAD }); f.ball(trim, [.066, 0, 0], [.04, .065 * s, .065 * s], { round: 10 }); if (kind === 'spiked') { f.horn(trim, [[.09, 0, 0], [.21, 0, 0]], .036, { round: 6 }); f.around(6, .19 * s, ([a, , b]) => f.horn(trim, [[.035, a, b], [.1, a * 1.08, b * 1.08]], .022, { round: 5 })) } }
      else if (kind === 'buckler') { f.turned(look, [0, 0, 0], [[.15 * s, 0], [.155 * s, .012], [.06 * s, .04], [0, .07]], { round: 14, turn: AHEAD }); f.hoop(trim, [.006, 0, 0], .15 * s, .013, { round: 14, turn: AHEAD }) }
      else {
        const outline: Point2[] = kind === 'kite' ? [[-.19, .2], [-.1, .28], [0, .3], [.1, .28], [.19, .2], [.17, .0], [.09, -.24], [0, -.42], [-.09, -.24], [-.17, .0]] : kind === 'tower' ? [[-.22, .4], [-.12, .45], [.12, .45], [.22, .4], [.23, -.4], [.12, -.45], [-.12, -.45], [-.23, -.4]] : kind === 'hex' ? [[-.13, .26], [.13, .26], [.25, 0], [.13, -.26], [-.13, -.26], [-.25, 0]] : kind === 'crescent' ? [[-.26, .12], [-.14, .02], [0, -.02], [.14, .02], [.26, .12], [.24, -.08], [.12, -.24], [0, -.3], [-.12, -.24], [-.24, -.08]] : [[-.2, .24], [0, .27], [.2, .24], [.2, .0], [.12, -.2], [0, -.31], [-.12, -.2], [-.2, .0]]
        flat(outline, .034, trim, .02); flat(outline.map(([a, b]): Point2 => [a * .86, b * .88]), .032, look, .036)
        if (kind === 'tower') { f.block(trim, [.05, 0, 0], [.035, .8 * s, .03], { edge: .2 }); f.ball(trim, [.055, 0, 0], [.045, .08, .08], { round: 10 }) }
      }
      if (sign) f.at([kind === 'round' || kind === 'spiked' ? .08 : .056, 0, 0], () => sign(f))
    })
  }
  lantern(look: Paint, light: Paint, on: number = PROP) { return this.on(on, f => { f.pipe(oak, [-.45, 0, 0], .016, .016, 1.02, 7); f.at([.56, 0, 0], [0, -PI / 2, 0], () => { f.mark('glow', [.18, -.12, 0]); f.bent(look, [[0, -.02, 0], [.1, .03, 0], [.18, -.02, 0]], .012, { round: 5 }); f.at([.18, -.1, 0], () => { f.gem(light, [0, -.12, 0], .06, .16, { sides: 6, tip: .3, foot: .25 }); f.turned(look, [0, .03, 0], [[.075, 0], [.02, .06], [0, .07]], { round: 8 }); f.turned(look, [0, -.13, 0], [[.0, -.02], [.06, 0], [.06, .016]], { round: 8 }); f.around(4, .062, ([x, , z]) => f.rod(look, [x, -.12, z], .006, .006, .16, { round: 4 })) }) }) }) }
  drum(look: Paint, skin_: Paint, trim: Paint, size = 1) { return this.on(CHEST, f => f.at([.27 * size, .04, 0], [0, .35, 0], () => { f.turned(look, [0, -.13 * size, 0], [[.0, 0], [.15 * size, 0], [.19 * size, .13 * size], [.17 * size, .25 * size], [0, .25 * size]], { round: 14 }); f.turned(skin_, [0, .118 * size, 0], [[.165 * size, 0], [.16 * size, .012], [0, .014]], { round: 14 }); f.hoop(trim, [0, .11 * size, 0], .178 * size, .016, { round: 14 }); f.hoop(trim, [0, -.1 * size, 0], .165 * size, .014, { round: 14 }); f.fine(() => f.around(8, .18 * size, ([x, , z], _, k) => f.bent(trim, [[x * .97, -.1 * size, z * .97], [x * (k % 2 ? 1.02 : .99), .1 * size, z * (k % 2 ? 1.02 : .99)]], .006, { round: 4 }))) })) }
  horn_(look: Paint = ivory, trim: Paint = brass, size = 1) { return this.on(PROP, f => { const s = size; f.mark('muzzle', [.37 * s, .3 * s, 0]); f.bent(look, [[-.12 * s, .0, 0], [.02 * s, -.02 * s, 0], [.16 * s, .0, 0], [.3 * s, .1 * s, 0], [.36 * s, .24 * s, 0]], [.018 * s, .028 * s, .04 * s, .06 * s, .09 * s], { round: 10 }); f.hoop(trim, [.355 * s, .23 * s, 0], .088 * s, .014, { round: 12, turn: [0, -.4, 0] }); f.hoop(trim, [.1 * s, -.012 * s, 0], .038 * s, .01, { round: 9, turn: AHEAD }) }) }
  book(look: Paint, page: Paint = plain(0xf0e6cc), on: number = OFF) { return this.on(on, f => f.at([.06, .02, 0], [0, .7, 0], () => { f.both(() => { f.block(look, [0, 0, .08], [.2, .018, .16], { edge: .1, turn: [0, 0, -.22] }); f.block(page, [0, .02, .075], [.18, .026, .14], { edge: .1, turn: [0, 0, -.22] }) }); f.rod(look, [-.1, 0, 0], .014, .014, .2, { turn: AHEAD, round: 6 }) })) }
}
const blendMetal = (look: Paint): Paint => ({ ...look, c: shade(look.c, .72), gloss: .4 })
export const orb = (stone: Paint, claw: Paint) => (f: Smith) => { f.ball(stone, [0, .07, 0], [.065, .065, .065], { round: 11 }); f.around(4, .045, ([x, , z]) => f.horn(claw, [[x * .5, -.02, z * .5], [x * 1.7, .05, z * 1.7], [x * 1.1, .13, z * 1.1]], .014, { round: 5 })) }
export const crystal = (stone: Paint, claw: Paint) => (f: Smith) => { f.gem(stone, [0, 0, 0], .055, .22, { sides: 6, tip: .4, foot: .25 }); f.hoop(claw, [0, .03, 0], .05, .012, { round: 8 }); f.both(() => f.horn(claw, [[0, 0, .03], [0, .08, .09], [0, .16, .075]], .016, { round: 5 })) }
export const skullTop = (eye: Paint = lamp(0xe07030)) => (f: Smith) => { f.ball(bone(BONE), [0, .08, 0], [.075, .08, .07], { round: 10 }); f.block(bone(BONE), [.04, .02, 0], [.06, .05, .06], { edge: .3 }); f.both(() => { f.ball(plain(INK), [.058, .08, .028], [.018, .02, .018], { round: 6 }); f.ball(eye, [.066, .08, .028], [.01, .011, .01], { round: 5 }); f.horn(ivory, [[0, .13, .05], [.0, .2, .11], [.03, .26, .1]], .02) }) }
