// What people consist of and what they wear, piece by piece: bodies, faces, armour, helmets, shields and weapons. Everything is
// measured for the small, sturdy build of moves.ts; `w` makes somebody broader. The bone a piece hangs on is named in each of them.
import { GEM, LAMP, METAL, paint, PLAIN, TEAM, type Paint, type Point2, type Vec } from '../../interstellar-defense/art/forge'
import { ARM, ARROW, BUILD, CAPE, CHEST, FOOT, HAND, HEAD, HEM, HIPS, LEG, OFF, PROP, SHIN, type Biped, type Rig } from './moves'
import type { Smith as Forge } from './smith'

/** Surfaces the forge does not know by itself. The shader of the troops gives each of them its grain. */
export const CLOTH = 6, SKIN = 11, FUR = 12, LEATHER = 13, MAIL = 14, WOOD = 15
/** Where a trail through the air begins and ends on somebody's weapon, one for each hand. */
export type Edge = readonly [bone: number, from: Vec, to: Vec]
/** What comes loose when somebody falls: see scene/loot.ts. */
export type Loot = 'sword' | 'cleaver' | 'axe' | 'great' | 'pike' | 'bow' | 'staff' | 'hammer' | 'club' | 'dagger' | 'lance' | 'kite' | 'round' | 'tower' | 'helm' | 'horned' | 'hat' | 'bone' | 'skull' | 'drum' | 'wing' | 'plate' | 'gear' | 'plank' | 'wheel' | 'stone' | 'ember'
export interface Model {
  rig: Rig
  build(f: Forge): void
  edge?: readonly Edge[]
  /** Where shots leave it. */
  muzzle?: readonly [bone: number, at: Vec]
  loot?: readonly Loot[]
  /** What flies off when it is struck: sparks from plate, chips from bone and stone, straw from cloth. Never blood. */
  chips?: 'steel' | 'cloth' | 'bone' | 'stone' | 'wood' | 'light' | 'ember'
  /** Whoever has chosen a calling may be built quite differently. */
  called?: Partial<Record<1 | 2, Model>>
  /** Falls to pieces instead of falling over. */
  breaks?: true
}

export const cloth = (c: number, to?: number) => paint(c, CLOTH, .1, to), skin = (c: number) => paint(c, SKIN, .3), fur = (c: number, to?: number) => paint(c, FUR, .2, to), leather = (c: number) => paint(c, LEATHER, .28), wood = (c: number) => paint(c, WOOD, .2)
export const metal = (c: number, gloss = .62) => paint(c, METAL, gloss), team = (c = 0xffffff, gloss = .14) => paint(c, TEAM, gloss), enamel = (c = 0xffffff) => paint(c, TEAM, .55), lamp = (c: number) => paint(c, LAMP, 0), gem = (c: number) => paint(c, GEM, .9), plain = (c: number, gloss = .3) => paint(c, PLAIN, gloss)
/** Cloth that blows in the wind, the more the further down it hangs. */
export const loose = (p: Paint): Paint => ({ ...p, gloss: .9 })

export const STEEL = metal(0xc3cedb), PALE = metal(0xdfe6ee, .7), IRON = metal(0x7b7e8a, .46), BLACK = metal(0x54545f, .42), GOLD = metal(0xe6af42, .68), BRASS = metal(0xb98a3f, .55), BRONZE = metal(0x9a6a3c, .5)
export const IVORY = cloth(0xf0e7cf), LINEN = cloth(0xcdbb95), BROWN = leather(0x7c4b2c), DARK = leather(0x45302a), TAN = leather(0xa9774a), OAK = wood(0x8a5c36), PINE = wood(0xb98d59), BONE = plain(0xdccba6, .3), HORN = paint(0x4c3a34, PLAIN, .45, 0xe2d0aa), INK = plain(0x241e24, .5)

/** The lengths of whoever is being dressed. */
let { arm: A, fore: F, thigh: T, shin: S, ankle: K } = BUILD
/** Clothes cut for somebody with arms and legs of his own. */
export const tailored = (build: Partial<Biped>, work: (f: Forge) => void) => (f: Forge) => {
  const before = [A, F, T, S, K]; ({ arm: A, fore: F, thigh: T, shin: S, ankle: K } = { ...BUILD, ...build })
  try { work(f) } finally { [A, F, T, S, K] = before }
}
/** Everybody is sturdier than nature made him: broad across the chest, with strong arms and large boots. */
/** In the space of an arm that hangs down, its own front looks towards the elbow. Turned like this, +x is ahead and +z away from the body. */
export const OUT: Vec = [-2.41, 0, 0]
const STOUT = 1.16, DEEP = 1.14, LIMB = 1.3, ARMS = 1.3, PADS = 1.26
/** A sheet that faces ahead: its outline runs to the right and up. */
export const panel = (f: Forge, look: Paint, [x, y, z]: Vec, outline: readonly Point2[], thick: number, o: { edge?: number; sharp?: boolean; pitch?: number; yaw?: number; roll?: number } = {}) => f.plate(look, [x, y, z], outline, thick, { edge: o.edge, sharp: o.sharp, turn: [Math.PI / 2 + (o.yaw ?? 0), 0, 0] })
const mirror = (half: readonly Point2[]): Point2[] => [...half, ...half.filter(([x]) => x !== 0).reverse().map(([x, y]): Point2 => [-x, y])]
/** A star with `n` points. */
export const star = (n: number, out: number, inn: number, turn = Math.PI / 2): Point2[] => Array.from({ length: n * 2 }, (_, k): Point2 => { const a = turn + k / n * Math.PI, r = k % 2 ? inn : out; return [Math.cos(a) * r, Math.sin(a) * r] })

// ---- bodies ------------------------------------------------------------------------------------------
/** Belly and hips, with a belt and whatever hangs from it. */
export function trunk(f: Forge, { tunic, belt = BROWN, buckle = BRASS, w = 1, d = 1, pouch = true }: { tunic: Paint; belt?: Paint; buckle?: Paint; w?: number; d?: number; pouch?: boolean }) {
  w *= STOUT; d *= DEEP
  f.on(HIPS).turned(tunic, [0, 0, 0], [[.07 * d, -.12], [.145 * d, -.07], [.158 * d, 0], [.148 * d, .1]], { wide: 1.2 * w / d })
  f.on(CHEST).turned(tunic, [0, 0, 0], [[.14 * d, -.05], [.152 * d, .05], [.168 * d, .16], [.155 * d, .26], [.09 * d, .335], [.05, .37]], { wide: 1.24 * w / d })
  f.on(HIPS).turned(belt, [0, .035, 0], [[.158 * d, -.03], [.17 * d, -.026], [.17 * d, .026], [.156 * d, .03]], { wide: 1.2 * w / d, round: 16 })
  f.block(buckle, [.17 * d, .035, 0], [.018, .062, .07], { edge: .2 })
  f.fine(() => { f.block(belt, [.176 * d, .035, 0], [.012, .034, .042]) })
  if (pouch) f.middle(() => { f.block(belt, [.1 * d, -.02, .17 * w], [.075, .08, .05], { edge: .2, turn: [.5, 0, 0] }); f.block(buckle, [.12 * d, -.012, .195 * w], [.014, .018, .012], { turn: [.5, 0, 0] }); f.rod(belt, [-.09 * d, -.03, -.17 * w], .032, .03, .075, { round: 8 }) })
}
/** Strips that hang round the hips: `front` and `back` alone are a loincloth, with sides a skirt. */
export function skirt(f: Forge, look: Paint, { trim, long = .2, w = 1, d = 1, sides = true, points = false }: { trim?: Paint; long?: number; w?: number; d?: number; sides?: boolean; points?: boolean } = {}) {
  w *= STOUT; d *= DEEP; f.on(HIPS)
  const strip = (x: number, z: number, yaw: number, wide: number, tall: number, look_: Paint) => f.at([x, .02, z], [yaw, .16, 0], () => {
    const low = points ? [[0, -tall - .04]] as Point2[] : [], half: Point2[] = [[wide * .42, 0], [wide * .5, -tall]]
    panel(f, look_, [0, 0, 0], [...half, ...low, [-wide * .5, -tall], [-wide * .42, 0]], .022)
    if (trim) f.middle(() => { f.block(trim, [.004, -tall + .012, 0], [.026, .02, wide * 1.01]) })
  })
  strip(.15 * d, 0, 0, .17 * w, long, look); strip(-.15 * d, 0, Math.PI, .19 * w, long * 1.05, look)
  if (sides) f.both(() => { strip(.105 * d, .125 * w, .86, .13 * w, long * .9, look); strip(-.105 * d, .125 * w, Math.PI - .86, .13 * w, long * .92, look) })
}
export function legs(f: Forge, { cloth: hose, boot = DARK, greave, trim = BRASS, w = 1, cuff = true }: { cloth: Paint; boot?: Paint; greave?: Paint; trim?: Paint; w?: number; cuff?: boolean }) {
  w *= LIMB
  f.both(s => {
    f.on(LEG[s]).rod(hose, [0, -T, 0], .064 * w, .088 * w, T + .015, { round: 9 })
    f.on(SHIN[s]).rod(greave ? hose : boot, [0, -S, 0], .052 * w, .064 * w, S, { round: 9 })
    f.ball(hose, [.005, 0, 0], [.068 * w, .064, .068 * w], { round: 8 })
    if (greave) {
      f.turned(greave, [.004, -S + .01, 0], [[.06 * w, 0], [.07 * w, .05], [.082 * w, .15], [.076 * w, .2]], { round: 10 })
      f.middle(() => { f.ball(greave, [.03, .01, 0], [.062 * w, .062, .066 * w], { round: 9 }); f.block(trim, [.086 * w, -.0, 0], [.02, .035, .035], { edge: .3 }) })
      f.fine(() => { f.hoop(trim, [.004, -S + .215, 0], .078 * w, .009, { round: 12 }); f.hoop(trim, [.004, -S + .02, 0], .064 * w, .008, { round: 12 }) })
    } else {
      if (cuff) f.turned(boot, [0, -.1, 0], [[.066 * w, 0], [.078 * w, .015], [.076 * w, .05], [.062 * w, .06]], { round: 10 })
      f.fine(() => { f.hoop(trim, [0, -.155, 0], .06 * w, .008, { round: 10 }) })
    }
    f.on(FOOT[s]).block(boot, [.035, -K + .05, 0], [.2 * w, .096, .124 * w], { edge: .22, taper: [.72, .84], lean: [-.02, 0] })
    f.block(INK, [.038, -K + .012, 0], [.216 * w, .026, .134 * w], { edge: .3 })
    f.fine(() => { f.ball(greave ?? boot, [.1 * w, -K + .045, 0], [.052 * w, .046, .06 * w], { round: 9 }); f.block(trim, [.02, -K + .098, 0], [.05, .018, .1 * w], { edge: .3 }) })
  })
}
/** Steel over the boots of those who have come up in the world. */
export function greaves(f: Forge, look: Paint, trim: Paint, w = 1) {
  w *= LIMB
  f.both(s => {
    f.on(SHIN[s]).turned(look, [.004, -S + .01, 0], [[.064 * w, 0], [.074 * w, .05], [.086 * w, .15], [.08 * w, .2]], { round: 10 })
    f.middle(() => { f.ball(look, [.03, .01, 0], [.066 * w, .066, .07 * w], { round: 9 }); f.block(trim, [.09 * w, -.0, 0], [.02, .035, .035], { edge: .3 }) })
    f.fine(() => { f.hoop(trim, [.004, -S + .215, 0], .082 * w, .009, { round: 12 }); f.hoop(trim, [.004, -S + .02, 0], .068 * w, .008, { round: 12 }); f.on(FOOT[s]).ball(look, [.1 * w, -K + .05, 0], [.058 * w, .05, .066 * w], { round: 9 }) })
  })
}
export function bracers(f: Forge, look: Paint, trim: Paint, w = 1, reach = F) {
  w *= ARMS
  f.both(s => { f.on(HAND[s]).turned(look, [0, -reach + .05, 0], [[.052 * w, 0], [.061 * w, .02], [.067 * w, .1], [.059 * w, .13]], { round: 9 }); f.fine(() => { f.hoop(trim, [0, -reach + .062, 0], .058 * w, .008, { round: 10 }); f.hoop(trim, [0, -reach + .165, 0], .065 * w, .008, { round: 10 }) }) })
}
export function arms(f: Forge, { sleeve, glove, bracer, trim = BRASS, bare, w = 1, reach = F }: { sleeve: Paint; glove: Paint; bracer?: Paint; trim?: Paint; /** Skin that shows between sleeve and glove. */ bare?: Paint; w?: number; reach?: number }) {
  w *= ARMS
  f.both(s => {
    f.on(ARM[s]).rod(sleeve, [0, -A, 0], .05 * w, .066 * w, A + .01, { round: 9 }); f.ball(sleeve, [0, -.005, 0], [.07 * w, .07 * w, .07 * w], { round: 9 })
    if (bare) f.fine(() => { f.hoop(trim, [0, -A * .82, 0], .054 * w, .009, { round: 10 }) })
    f.on(HAND[s]).rod(bare ?? sleeve, [0, -reach + .03, 0], .04 * w, .052 * w, reach - .02, { round: 9 }); f.ball(bare ?? sleeve, [0, 0, 0], [.052 * w, .05 * w, .052 * w], { round: 8 })
    if (bracer) { f.turned(bracer, [0, -reach + .05, 0], [[.049 * w, 0], [.058 * w, .02], [.064 * w, .1], [.056 * w, .13]], { round: 9 }); f.fine(() => { f.hoop(trim, [0, -reach + .062, 0], .055 * w, .008, { round: 10 }); f.hoop(trim, [0, -reach + .165, 0], .062 * w, .008, { round: 10 }) }) }
    f.ball(glove, [.004, -reach, 0], [.062 * w, .066 * w, .058 * w], { round: 9 })
    f.fine(() => { for (let k = 0; k < 4; k++) f.ball(glove, [.046 * w, -reach + .034 - k * .024, .004], [.024 * w, .0145, .034 * w], { round: 6 }); f.ball(glove, [.03 * w, -reach + .045, -.04 * w], [.03 * w, .018, .02 * w], { round: 6 }) })
  })
}
/** Layers over the shoulder, one below the other. */
export function pauldron(f: Forge, look: Paint, trim: Paint, size = 1, { spike, layers = 3 }: { spike?: Paint; layers?: number } = {}) {
  size *= PADS
  f.both(s => {
    f.on(ARM[s]).at([0, 0, 0], OUT, () => {
      for (let k = 0; k < layers; k++) f.at([0, .02 - k * .036 * size, .01 * size], [0, 0, .3 + k * .12], () => {
        const r = (.108 - k * .008) * size
        f.ball(look, [0, -.03, 0], [r, r * .92, r], { round: 12, from: .5, to: 1 })
        f.middle(() => { f.hoop(trim, [0, -.03, 0], r, .0095 * size, { round: 14 }) })
      })
      if (spike) for (const [x, z, k] of [[0, .05, 1], [.045, .03, .7], [-.045, .03, .7]]) f.rod(spike, [x * size, .055 * size, z * size], .024 * size * k, 0, .15 * size * k, { round: 6, turn: [0, x * 9, .75] })
    })
  })
}
export function cuirass(f: Forge, look: Paint, trim: Paint, { w = 1, d = 1, ridge = true }: { w?: number; d?: number; ridge?: boolean } = {}) {
  w *= STOUT; d *= DEEP
  const wide = 1.23 * w / d
  f.on(CHEST).turned(look, [0, 0, 0], [[.146 * d, -.03], [.162 * d, .05], [.187 * d, .16], [.176 * d, .255], [.12 * d, .318]], { wide, round: 18 })
  f.middle(() => { f.hoop(trim, [0, .322, 0], .115 * d, .013, { round: 16, tall: .8 }); f.hoop(trim, [0, -.024, 0], .154 * d * (1 + (wide - 1) * .45), .012, { round: 16 }) })
  if (ridge) f.fine(() => { f.block(trim, [.186 * d, .14, 0], [.02, .2, .022], { turn: [0, -.05, 0] }); f.both(() => { f.block(trim, [.172 * d, .22, .075 * w], [.018, .02, .12], { turn: [.42, 0, .5] }) }) })
  f.on(HIPS).turned(look, [0, .03, 0], [[.166 * d, -.02], [.16 * d, .035], [.148 * d, .075]], { wide: 1.2 * w / d, round: 16 })
}
/** Plates that cover the hips. */
export function tassets(f: Forge, look: Paint, trim: Paint, { w = 1, d = 1 }: { w?: number; d?: number } = {}) {
  w *= STOUT; d *= DEEP
  f.on(HIPS).both(() => { for (const [x, z, yaw] of [[.115 * d, .115 * w, .62], [-.1 * d, .13 * w, 2.4]]) f.at([x, .01, z], [yaw, .2, 0], () => { panel(f, look, [0, 0, 0], [[.062, 0], [.074, -.1], [.03, -.165], [-.05, -.14], [-.064, 0]], .022, { edge: .4 }); f.fine(() => { f.block(trim, [.008, -.05, 0], [.018, .012, .12]) }) }) })
}
/** Cloth without seams that hangs from several bones: every row of points belongs to the bone it is given, and what lies between two rows bends with both. */
function drape(f: Forge & { first?: number }, { c, kind, gloss }: Paint, rows: readonly { bone: number; from: number; at: readonly Vec[] }[]) {
  const many = rows[0].at.length, first = f.p.length / 3, all = rows.map(r => r.at.map(([x, y, z]): Vec => [x, y + r.from, z])), way = (r: number, k: number): Vec => {
    const a = all[Math.max(0, r - 1)][k], b = all[Math.min(all.length - 1, r + 1)][k], d = all[r][Math.max(0, k - 1)], e = all[r][Math.min(many - 1, k + 1)], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - d[0], e[1] - d[1], e[2] - d[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]
  }
  for (const side of [0, 1]) rows.forEach(({ bone, at, from }, r) => { f.on(bone); at.forEach(([x, y, z], k) => { const n = way(r, k), s = side ? -1 : 1, by = side ? .62 : 1; f.p.push(x + (side ? .012 : 0), y, z); f.n.push(n[0] * s, n[1] * s, n[2] * s); f.c.push((c >> 16 & 255) * by, (c >> 8 & 255) * by, (c & 255) * by); f.meta.push(bone + (f.first ?? 0), kind, Math.round(gloss * 255), Math.round((1 - .04 - from) * 80) + 1) }) })
  for (let side = 0; side < 2; side++) for (let r = 1; r < rows.length; r++) for (let k = 1; k < many; k++) { const o = first + side * rows.length * many, a = o + (r - 1) * many + k - 1, b = a + 1, d = o + r * many + k - 1, e = d + 1; if (side) f.index.push(a, b, d, b, e, d); else f.index.push(a, d, b, b, d, e) }
}
/** A cape in one piece that hangs from two bones, so that its hem lags behind. It falls in folds. */
export function cape(f: Forge, look: Paint, trim: Paint, { w = 1, long = .62 }: { w?: number; long?: number } = {}) {
  const cols = [11, 7, 4][f.far], heights = f.far === 2 ? [.02, -.26, -long] : f.far ? [.02, -.16, -.3, -.46, -long] : [.03, -.05, -.15, -.25, -.34, -.44, -.54, -long]
  const point = (y: number, u: number, out = 0): Vec => { const t = Math.min(1, -y / .62 + .05), fold = .5 + .5 * Math.cos(u * 8.4); return [-(.005 + .034 * t) * fold + .055 * u * u * (1 - .7 * t) - out, y - (y <= -long ? fold * .022 : 0), u * (.15 + .095 * Math.max(0, t)) * w * STOUT] }
  // The rows of the hem are measured from the hem's own joint.
  const row = (y: number, out = 0) => { const low = y < -.29, from = low ? -.3 : 0; return { bone: low ? HEM : CAPE, from, at: Array.from({ length: cols }, (_, k): Vec => { const [x, h, z] = point(y, k / (cols - 1) * 2 - 1, out); return [x, h - from, z] }) } }
  drape(f, loose(look), heights.map(y => row(y))); f.middle(() => { drape(f, loose(trim), [-long + .055, -long].map(y => row(y, .007))) })
}

// ---- heads -------------------------------------------------------------------------------------------
export const HEAD_AT: Vec = [.012, .222, 0]
/** A human face. Hair takes its colour from whoever wears it. */
export function face(f: Forge, { tone = 0xf2b78f, hair = true, beard = false, stern = true, lash = false }: { tone?: number; hair?: boolean; beard?: boolean; stern?: boolean; lash?: boolean } = {}) {
  const s = skin(tone), h: Paint = { ...fur(0xffffff), gloss: .8 }
  f.on(HEAD).ball(s, HEAD_AT, [.2, .212, .196], { round: 16 }); f.ball(s, [.03, .13, 0], [.166, .11, .15], { round: 14 })
  f.rod(s, [-.005, -.04, 0], .066, .07, .1, { round: 9 })
  f.fine(() => { f.ball(s, [.212, .178, 0], [.03, .026, .026], { round: 8 }) })
  f.both(() => {
    f.middle(() => { f.ball(plain(0xfdf8ee, .5), [.176, .228, .072], [.03, .044, .036], { round: 10 }); f.ball(plain(0x2a3550, .85), [.196, .224, .068], [.018, .032, .024], { round: 9 }) })
    f.fine(() => { f.ball(plain(0xffffff, .9), [.213, .238, .062], [.005, .009, .007], { round: 6 }); f.block(h, [.194, .283, .074], [.03, .02, .078], { edge: .3, turn: [0, .1, stern ? -.3 : .04] }); f.ball(s, [.0, .19, .196], [.032, .044, .022], { round: 8 }) })
    if (lash) f.fine(() => { f.block(INK, [.2, .268, .078], [.02, .012, .07], { turn: [0, 0, -.12] }) })
  })
  f.fine(() => { f.block(plain(0x8a4a42), [.19, .108, 0], [.02, .013, .064], { edge: .3 }) })
  // Under a hat, hair only shows in the neck.
  f.middle(() => { f.ball(h, [-.09, .15, 0], [.13, .15, .18], { round: 12 }) })
  if (hair) { f.ball(h, [-.018, .25, 0], [.208, .216, .21], { round: 14, from: .46, turn: [0, .5, 0] }); f.middle(() => { for (let k = 0; k < 3; k++) f.ball(h, [.12 - k * .02, .38 - k * .012, (k - 1) * .085], [.09, .05, .055], { round: 8, turn: [0, -.5, 0] }) }) }
  if (beard) { f.ball(h, [.07, .09, 0], [.145, .095, .15], { round: 12, turn: [0, .2, 0] }); f.fine(() => { f.block(h, [.2, .132, .03], [.03, .024, .07], { edge: .4, turn: [.2, 0, -.2] }); f.block(h, [.2, .132, -.03], [.03, .024, .07], { edge: .4, turn: [-.2, 0, .2] }); f.ball(h, [.12, .0, 0], [.07, .07, .075], { round: 8 }) }) }
}
/** A face of the horde: heavy brow, burning eyes, tusks and ears that stick out. */
export function fiend(f: Forge, { tone = 0x8f6a62, eye = 0xffb14a, tusk = true, ear = .16, jaw = 1, snout = 0, size = 1 }: { tone?: number; eye?: number; tusk?: boolean; ear?: number; jaw?: number; snout?: number; size?: number } = {}) {
  const s = skin(tone), z = size
  f.on(HEAD).ball(s, HEAD_AT, [.198 * z, .2 * z, .2 * z], { round: 16 }); f.ball(s, [.05 + snout * .05, .125, 0], [.168 * z, .112 * jaw, .17 * z], { round: 14 }); f.rod(s, [-.005, -.04, 0], .074, .08, .1, { round: 9 })
  if (snout) f.ball(s, [.19, .165, 0], [.06 + snout * .05, .05, .07], { round: 10 })
  f.middle(() => { f.block(s, [.172, .272, 0], [.075, .05, .27 * z], { edge: .4, turn: [0, .2, 0] }) })
  f.both(() => {
    f.middle(() => { f.ball(INK, [.182, .226, .074], [.022, .036, .046], { round: 9 }) })
    f.ball(lamp(eye), [.196, .222, .072], [.016, .021, .032], { round: 8 })
    f.fine(() => { f.ball(INK, [.21, .222, .066], [.004, .015, .007], { round: 6 }) })
    if (ear) f.at([-.01, .22, .17 * z], [.5, 0, -.25], () => { f.plate(s, [0, 0, .012], [[.045, -.04], [.05, .035], [-ear * .4, .06], [-ear, .045], [-ear * .5, -.03]], .03, { sharp: true }) })
    if (tusk) f.fine(() => { f.bent(BONE, [[.19, .1, .07], [.225, .12, .082], [.226, .165, .086]], [.018, .014, .002], { round: 6 }) })
  })
  f.fine(() => { f.ball(s, [.214, .182, 0], [.03, .026, .036], { round: 8 }); f.block(INK, [.2 + snout * .03, .094, 0], [.022, .02, .11], { edge: .3 }) })
}
/** Two horns that grow out of the temples: `long` of them, bent up by `up` and back by `back`. */
export function horns(f: Forge, { look = HORN, long = .22, up = 1, back = 0, thick = .045, at = [.03, .33, .15] }: { look?: Paint; long?: number; up?: number; back?: number; thick?: number; at?: Vec } = {}) {
  f.on(HEAD).both(() => { const [x, y, z] = at; f.bent(look, [[x, y, z - .03], [x - back * .3 * long, y + .1 * long, z + .32 * long], [x - back * .6 * long, y + .5 * long * up, z + .6 * long], [x - back * long + .02, y + long * up, z + .62 * long]], [thick, thick * .84, thick * .55, .003], { round: 8 }) })
}

// ---- helmets -----------------------------------------------------------------------------------------
export const dome = (f: Forge, look: Paint, r = 1, from = .47, tilt = .34) => f.on(HEAD).ball(look, [HEAD_AT[0] - .004, HEAD_AT[1] + .02, 0], [.224 * r, .232 * r, .224 * r], { round: 18, from, turn: [0, tilt, 0] })
/** A plume from brow to neck. */
export function crest(f: Forge, look: Paint, { tall = .13, long = 1, from = .12, base = GOLD }: { tall?: number; long?: number; from?: number; base?: Paint } = {}) {
  f.on(HEAD); const l = loose(look)
  for (let k = 0; k < 6; k++) { const a = .32 + k * .36 * long, r = .235, x = Math.cos(a) * r, y = .24 + Math.sin(a) * r; f.ball(l, [x - .01, y + tall * .42, 0], [tall * .5, tall * (.72 - Math.abs(k - 2) * .05), .036], { round: 9, turn: [0, a - 1.2, 0] }) }
  f.middle(() => { f.bent(base, [[from + .09, .36, 0], [.06, .468, 0], [-.05, .474, 0], [-.16, .4, 0], [-.212, .28, 0]], .017, { round: 6 }) })
}
/** Iron hat with a wide brim, for those who had to bring their own. */
export function kettle(f: Forge, look: Paint, trim: Paint) {
  f.on(HEAD).turned(look, [0, .3, 0], [[.275, -.03], [.28, -.018], [.212, .02], [.2, .08], [.13, .16], [0, .19]], { round: 18 })
  f.middle(() => { f.hoop(trim, [0, .322, 0], .211, .011, { round: 18 }) }); f.fine(() => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; f.ball(trim, [Math.cos(a) * .215, .322, Math.sin(a) * .215], [.014, .014, .014], { round: 6 }) } })
}
/** An open helmet with cheek pieces and a guard for the nose. */
export function barbute(f: Forge, look: Paint, trim: Paint, { nose = true, neck = true }: { nose?: boolean; neck?: boolean } = {}) {
  dome(f, look)
  f.both(() => { f.at([.07, .2, .19], [.14, 0, .08], () => { f.plate(look, [0, 0, 0], [[.075, .1], [.09, .0], [.06, -.1], [0, -.13], [-.07, -.09], [-.1, .08]], .026, { edge: .5 }) }); f.fine(() => { f.ball(trim, [.01, .285, .222], [.022, .022, .012], { round: 8 }) }) })
  if (neck) f.ball(look, [-.03, .2, 0], [.212, .2, .222], { round: 14, from: .12, to: .5, turn: [0, -.7, 0] })
  f.middle(() => { f.at([HEAD_AT[0], HEAD_AT[1] + .012, 0], [0, .34, 0], () => { f.hoop(trim, [0, 0, 0], .226, .014, { round: 20 }) }); if (nose) f.block(trim, [.224, .245, 0], [.022, .13, .03], { edge: .3, taper: [1, .7], turn: [0, .06, 0] }) })
}
/** The whole head behind steel, with a slit for the eyes. */
export function greathelm(f: Forge, look: Paint, trim: Paint) {
  f.on(HEAD).turned(look, [.01, .0, 0], [[.17, .03], [.2, .06], [.226, .16], [.23, .3], [.19, .41], [.1, .465], [0, .475]], { round: 18 })
  f.block(INK, [.222, .24, 0], [.036, .036, .25], { edge: .2 }); f.block(trim, [.236, .2, 0], [.026, .3, .036], { edge: .3 }); f.fine(() => { f.block(trim, [.228, .272, 0], [.03, .02, .28]); f.block(trim, [.228, .206, 0], [.03, .018, .28]); f.both(() => { for (let k = 0; k < 6; k++) f.ball(INK, [.216, .15 - (k % 3) * .034, .05 + Math.floor(k / 3) * .035], [.01, .009, .009], { round: 6 }) }) })
  f.middle(() => { f.hoop(trim, [.01, .06, 0], .203, .012, { round: 18 }) })
}
/** Feathers on both sides of a helmet. */
export function wings(f: Forge, look: Paint, trim: Paint, size = 1) {
  f.on(HEAD).both(() => { f.at([-.02, .3, .22], [-.3, 0, .18], () => { for (let k = 0; k < 4; k++) { const l = (.27 - k * .045) * size; f.plate(look, [-.01 * k, -.012 * k, .012 * k], [[.04, -.02], [.03, .05], [-l * .5, .07 + l * .34 - k * .02], [-l, .05 + l * .5 - k * .05], [-l * .6, .0 + k * -.01]], .016, { sharp: true }) } f.ball(trim, [.02, .01, .01], [.036, .036, .022], { round: 9 }) }) })
}
export function hood(f: Forge, look: Paint, trim?: Paint) {
  f.on(HEAD).ball(look, [-.022, .235, 0], [.238, .246, .232], { round: 16, from: .3, turn: [0, .75, 0] }); f.ball(look, [-.05, .09, 0], [.19, .12, .2], { round: 14 })
  f.middle(() => { f.bent(look, [[-.12, .4, 0], [-.24, .36, 0], [-.32, .24, 0]], [.1, .065, .012], { round: 8 }) }); if (trim) f.fine(() => { f.at([.095, .222, 0], [0, -1.32, 0], () => { f.hoop(trim, [0, 0, 0], .196, .02, { round: 18 }) }) })
}

// ---- shields -----------------------------------------------------------------------------------------
const KITE = mirror([[0, .3], [.14, .285], [.2, .2], [.19, .02], [.12, -.18], [0, -.36]]), TOWER = mirror([[0, .37], [.17, .35], [.215, .28], [.215, -.26], [.17, -.34], [0, -.37]]), HEATER = mirror([[0, .24], [.17, .25], [.19, .08], [.14, -.12], [0, -.29]])
const scaled = (rim: readonly Point2[], k: number): Point2[] => rim.map(([x, y]) => [x * k, y * k])
/** The kingdom's sign: a tower under a star. */
function sign(f: Forge, look: Paint, x: number, y: number, k = 1) {
  panel(f, look, [x, y, 0], scaled([[-.075, -.1], [.075, -.1], [.06, -.075], [.05, .02], [.07, .035], [.07, .075], [.042, .075], [.042, .05], [.016, .05], [.016, .075], [-.016, .075], [-.016, .05], [-.042, .05], [-.042, .075], [-.07, .075], [-.07, .035], [-.05, .02], [-.06, -.075]], k), .016)
  f.fine(() => { panel(f, look, [x, y + .135 * k, 0], star(5, .042 * k, .018 * k), .016) })
}
export function shield(f: Forge, form: 'kite' | 'tower' | 'heater', field: Paint, rim: Paint, mark: Paint, k = 1) {
  k *= 1.2
  const shape = scaled(form === 'kite' ? KITE : form === 'tower' ? TOWER : HEATER, k)
  f.on(OFF); panel(f, rim, [0, 0, 0], shape, .036, { edge: .45 }); panel(f, field, [.014, 0, 0], scaled(shape, .87), .03, { edge: .3 })
  f.middle(() => { sign(f, mark, .034, form === 'tower' ? .05 * k : .02 * k, form === 'tower' ? 1.25 * k : 1.05 * k) })
  f.fine(() => { for (const [z, y] of shape) f.ball(rim, [.02, y * .935, z * .935], [.013, .013, .013], { round: 6 }); f.block(BROWN, [-.03, .02, 0], [.02, .03, .2 * k]); f.block(DARK, [-.022, 0, 0], [.012, .3 * k, .24 * k]) })
}
export function buckler(f: Forge, field: Paint, rim: Paint, boss: Paint, r = .22, spikes = 0) {
  f.on(OFF).at([0, 0, 0], [0, -Math.PI / 2, 0], () => {
    f.turned(field, [0, -.01, 0], [[0, 0], [r, .0], [r, .018], [r * .5, .034], [0, .04]], { round: 18 }); f.hoop(rim, [0, .006, 0], r, .019, { round: 20 }); f.ball(boss, [0, .03, 0], [r * .3, r * .24, r * .3], { round: 12, from: .5 })
    f.fine(() => { for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; f.ball(rim, [Math.cos(a) * r * .72, .026, Math.sin(a) * r * .72], [.013, .011, .013], { round: 6 }) } })
    f.middle(() => { for (let k = 0; k < spikes; k++) { const a = (k + .5) / spikes * Math.PI * 2; f.rod(rim, [Math.cos(a) * r, .006, Math.sin(a) * r], .02, 0, .08, { round: 6, turn: [-a, -Math.PI / 2, 0] }) } })
  })
}

// ---- weapons: the grip is where they are held, the point lies ahead, the edge of an axe looks down ---------
const grip = (f: Forge, wrap: Paint, from: number, to: number, r = .02) => { f.at([from, 0, 0], [0, -Math.PI / 2, 0], () => { f.rod(wrap, [0, 0, 0], r, r, to - from, { round: 7 }) }) }
export function sword(f: Forge, { blade = PALE, hilt = GOLD, wrap = BROWN, long = .82, wide = .07, bone = PROP, glow }: { blade?: Paint; hilt?: Paint; wrap?: Paint; long?: number; wide?: number; bone?: number; glow?: Paint } = {}) {
  f.on(bone); grip(f, wrap, -.08, .085, .026); f.ball(hilt, [-.1, 0, 0], [.038, .038, .034], { round: 8 }); f.block(hilt, [.09, 0, 0], [.042, .25, .056], { edge: .35 }); f.fine(() => { for (const y of [.125, -.125]) f.ball(hilt, [.094, y, 0], [.03, .03, .03], { round: 7 }) })
  f.plate(blade, [.09, 0, 0], [[0, -wide], [long * .82, -wide * .84], [long, 0], [long * .82, wide * .84], [0, wide]], .026, { sharp: true }); f.fine(() => { f.block(glow ?? { ...blade, c: 0xa9b8c8 }, [.09 + long * .36, 0, 0], [long * .66, .018, .03]) })
}
/** A heavy one-sided blade of the horde. */
export function cleaver(f: Forge, { blade = metal(0x9a9aa2, .5), wrap = DARK, long = .7, bone = PROP, notch = true }: { blade?: Paint; wrap?: Paint; long?: number; bone?: number; notch?: boolean } = {}) {
  f.on(bone); grip(f, wrap, -.07, .08); f.ball(BONE, [-.085, 0, 0], [.026, .03, .026], { round: 7 }); f.block(IRON, [.085, -.01, 0], [.03, .12, .05], { edge: .3 })
  f.plate(blade, [.09, 0, 0], [[0, -.045], [long * .3, -.07], ...(notch ? [[long * .42, -.045], [long * .5, -.092]] as Point2[] : []), [long * .8, -.15], [long, -.07], [long * 1.06, .08], [long * .7, .06], [0, .045]], .034, { sharp: true })
}
export function axe(f: Forge, { shaft = OAK, blade = STEEL, trim = BRASS, from = -.12, long = .6, size = 1, double = false, bone = PROP }: { shaft?: Paint; blade?: Paint; trim?: Paint; from?: number; long?: number; size?: number; double?: boolean; bone?: number } = {}) {
  f.on(bone); grip(f, shaft, from, long, .02); f.ball(trim, [from, 0, 0], [.028, .028, .028], { round: 8 }); f.fine(() => { grip(f, BROWN, from + .05, from + .2, .024) })
  const x = long - .09 * size, head: Point2[] = [[-.035, 0], [-.03, -.05], [-.12, -.16], [-.06, -.2], [.03, -.215], [.11, -.19], [.15, -.14], [.05, -.05], [.045, 0]].map(([a, b]) => [a * size, b * size])
  f.plate(blade, [x, 0, 0], head, .036 * size, { sharp: true }); f.block(trim, [x, 0, 0], [.1 * size, .07 * size, .06 * size], { edge: .3 })
  if (double) f.plate(blade, [x, 0, 0], head.map(([a, b]): Point2 => [a, -b]).reverse(), .036 * size, { sharp: true }); else f.middle(() => { f.rod(blade, [x, .02, 0], .026 * size, 0, .12 * size, { round: 6 }) })
  f.middle(() => { f.at([long, 0, 0], [0, -Math.PI / 2, 0], () => { f.rod(trim, [0, -.01, 0], .026, .006, .07 * size, { round: 6 }) }) })
}
export function pike(f: Forge, { shaft = PINE, head = STEEL, trim = BRASS, from = -.5, long = 1.45, size = 1, flag }: { shaft?: Paint; head?: Paint; trim?: Paint; from?: number; long?: number; size?: number; flag?: Paint } = {}) {
  f.on(PROP); grip(f, shaft, from, long, .018); f.at([long, 0, 0], [0, -Math.PI / 2, 0], () => { f.rod(trim, [0, -.05, 0], .028, .024, .06, { round: 7 }) })
  f.plate(head, [long, 0, 0], [[0, -.026], [.06, -.056 * size], [.25 * size, 0], [.06, .056 * size], [0, .026]], .026, { sharp: true }); f.fine(() => { f.at([from, 0, 0], [0, Math.PI / 2, 0], () => { f.rod(IRON, [0, 0, 0], .024, .004, .07, { round: 6 }) }) })
  if (flag) f.middle(() => { f.plate(loose(flag), [long - .05, 0, .004], [[0, -.02], [-.02, -.2], [-.1, -.14], [-.2, -.17], [-.2, -.02]], .012) })
}
export function hammer(f: Forge, { shaft = OAK, head = STEEL, trim = GOLD, from = -.14, long = .7, size = 1, spike = true }: { shaft?: Paint; head?: Paint; trim?: Paint; from?: number; long?: number; size?: number; spike?: boolean } = {}) {
  f.on(PROP); grip(f, shaft, from, long, .023); f.ball(trim, [from, 0, 0], [.032, .032, .032], { round: 8 }); f.block(head, [long, -.02, 0], [.17 * size, .3 * size, .17 * size], { edge: .2 }); f.middle(() => { for (const y of [-.13, .09]) f.block(trim, [long, y * size, 0], [.186 * size, .035 * size, .186 * size], { edge: .2 }) }); if (spike) f.at([long + .08 * size, -.02, 0], [0, -Math.PI / 2, 0], () => { f.rod(trim, [0, 0, 0], .032 * size, 0, .1 * size, { round: 6 }) })
}
/** A tree trunk, or what is left of one. */
export function club(f: Forge, { look = OAK, spike = BONE, from = -.2, long = 1, thick = .12, spikes = 7 }: { look?: Paint; spike?: Paint; from?: number; long?: number; thick?: number; spikes?: number } = {}) {
  f.on(PROP).at([from, 0, 0], [0, -Math.PI / 2, 0], () => { f.turned(look, [0, 0, 0], [[0, 0], [thick * .34, 0], [thick * .4, long * .3], [thick * .8, long * .62], [thick, long * .86], [thick * .82, long], [0, long * 1.03]], { round: 10 }); f.middle(() => { f.hoop(IRON, [0, long * .55, 0], thick * .74, thick * .12, { round: 12 }) }) })
  f.middle(() => { for (let k = 0; k < spikes; k++) { const a = k * 2.4, x = from + long * (.62 + k % 3 * .12), r = thick * .85; f.at([x, 0, 0], [0, 0, a], () => { f.rod(spike, [0, r, 0], thick * .2, 0, thick * .8, { round: 6 }) }) } })
}
export function bow(f: Forge, look: Paint, trim: Paint, size = 1) {
  f.on(OFF); const r = .4 * size
  f.bent(look, [[-.1 * size, r, 0], [.0, r * .86, 0], [.055 * size, r * .45, 0], [.035, 0, 0], [.055 * size, -r * .45, 0], [.0, -r * .86, 0], [-.1 * size, -r, 0]], [.008, .015, .022, .026, .022, .015, .008], { round: 7 })
  f.middle(() => { f.block(trim, [.035, 0, 0], [.04, .1, .046], { edge: .3 }); f.both(() => { f.ball(trim, [-.095 * size, r * .98, 0], [.014, .03, .014], { round: 6 }); f.ball(trim, [-.095 * size, -r * .98, 0], [.014, .03, .014], { round: 6 }) }); f.bent(plain(0xf3ead2), [[-.1 * size, r, 0], [-.1 * size, 0, 0], [-.1 * size, -r, 0]], .006, { round: 4 }) })
  arrow(f, .5 * Math.sqrt(size), IVORY)
}
/** What lies on the string: from the notch ahead. */
export function arrow(f: Forge, long: number, feather: Paint, thick = .01) {
  f.on(ARROW).pipe(PINE, [-.02, 0, 0], thick, thick, long, 5); f.rod(STEEL, [long - .03, 0, 0], thick * 2.6, 0, .09, { round: 5, turn: [0, -Math.PI / 2, 0] }); f.middle(() => { for (const a of [0, 2.1, 4.2]) f.plate(feather, [0, 0, 0], [[-.02, .004], [.0, .036], [.09, .03], [.12, .004]], .006, { turn: [0, 0, a] }) })
}
/** A lance: thick at the hand, with a guard before it, and pointed at the end. */
export function lance(f: Forge, { shaft = IVORY, spiral, guard = GOLD, tip = STEEL, long = 1.62 }: { shaft?: Paint; spiral?: Paint; guard?: Paint; tip?: Paint; long?: number } = {}) {
  f.on(PROP).at([-.46, 0, 0], [0, -Math.PI / 2, 0], () => { f.turned(shaft, [0, 0, 0], [[.018, 0], [.032, .03], [.036, .3], [.026, .4], [.026, .52], [.052, .6], [.03, long + .3]], { round: 9 }); f.turned(guard, [0, .54, 0], [[.03, 0], [.115, .03], [.12, .05], [.04, .14]], { round: 14 }); f.turned(tip, [0, long + .28, 0], [[.034, 0], [.044, .04], [0, .2]], { round: 8 }); if (spiral) f.middle(() => { for (let k = 0; k < 5; k++) f.hoop(spiral, [0, .74 + k * .2, 0], .05 - k * .004, .014, { round: 10, turn: [0, .3, 0] }) }) })
}
export function crossbow(f: Forge, look: Paint, trim: Paint) {
  f.on(OFF).block(look, [.02, 0, 0], [.5, .06, .06], { edge: .25, taper: [1, .8] }); f.block(look, [-.2, -.045, 0], [.14, .1, .05], { edge: .25, turn: [0, .3, 0] })
  f.bent(trim, [[.12, .01, .3], [.2, .015, .17], [.245, .015, 0], [.2, .015, -.17], [.12, .01, -.3]], [.01, .018, .026, .018, .01], { round: 7 }); f.fine(() => { f.bent(plain(0xf3ead2), [[.12, .01, .3], [-.02, .035, 0], [.12, .01, -.3]], .005, { round: 4 }) }); f.block(trim, [.25, .0, 0], [.03, .08, .08], { edge: .3 }); f.block(PALE, [.12, .038, 0], [.3, .01, .02])
  arrow(f, .27, IVORY, .012)
}
export function quiver(f: Forge, look: Paint, trim: Paint, feather: Paint) {
  f.on(CHEST).at([-.2, .1, .06], [0, .0, -.42], () => { f.rod(look, [0, -.2, 0], .058, .07, .34, { round: 9 }); f.middle(() => { f.hoop(trim, [0, .13, 0], .07, .012, { round: 12 }); f.hoop(trim, [0, -.16, 0], .06, .01, { round: 12 }) }); for (let k = 0; k < (f.far ? 3 : 6); k++) { const a = k / 6 * Math.PI * 2; f.at([Math.cos(a) * .036, .13, Math.sin(a) * .036], [0, Math.cos(a) * -.1, Math.sin(a) * .1], () => { f.rod(PINE, [0, 0, 0], .007, .007, .12, { round: 4 }); f.block(feather, [0, .12, 0], [.035, .07, .008]); f.block(feather, [0, .12, 0], [.008, .07, .035]) }) } })
}
export function staff(f: Forge, { shaft = OAK, trim = BRASS, stone, from = -.55, long = .62, claws = 3 }: { shaft?: Paint; trim?: Paint; stone: Paint; from?: number; long?: number; claws?: number }) {
  f.on(PROP); grip(f, shaft, from, long, .02); f.at([long, 0, 0], [0, -Math.PI / 2, 0], () => { f.hoop(trim, [0, -.01, 0], .03, .012, { round: 10 }); f.gem(stone, [0, .03, 0], .058, .17, { foot: .3 }); f.middle(() => { for (let k = 0; k < claws; k++) { const a = k / claws * Math.PI * 2; f.bent(trim, [[Math.cos(a) * .03, 0, Math.sin(a) * .03], [Math.cos(a) * .095, .07, Math.sin(a) * .095], [Math.cos(a) * .06, .17, Math.sin(a) * .06]], [.015, .013, .003], { round: 6 }) } }) })
}
/** One axe that is thrown, short and nasty. */
export function hatchet(f: Forge, bone = PROP, k = 1) { axe(f, { shaft: OAK, blade: metal(0x9a9aa2, .5), trim: IRON, from: -.08 * k, long: .42 * k, size: .72 * k, bone }) }

// ---- the wardrobe of those who have no tailor -----------------------------------------------------------
/** Bare feet with claws. */
export function paws(f: Forge, { hose, hide, wrap, claw = BONE, w = 1 }: { hose: Paint; hide: Paint; wrap?: Paint; claw?: Paint; w?: number }) {
  w *= LIMB
  f.both(s => {
    f.on(LEG[s]).rod(hose, [0, -T, 0], .062 * w, .09 * w, T + .015, { round: 9 })
    f.on(SHIN[s]).rod(hide, [0, -S, 0], .046 * w, .064 * w, S, { round: 9 }); f.ball(hide, [.006, 0, 0], [.068 * w, .066, .068 * w], { round: 8 })
    if (wrap) f.middle(() => { for (let k = 0; k < 3; k++) f.hoop(wrap, [0, -S * .36 - k * .05, 0], .056 * w, .016, { round: 9, turn: [0, .14 - k * .13, .1] }) })
    f.on(FOOT[s]).ball(hide, [.035, -K + .045, 0], [.105 * w, .052, .07 * w], { round: 10 })
    f.middle(() => { for (const z of [-.045, 0, .045]) f.pipe(claw, [.1 * w - Math.abs(z) * .3, -K + .035, z * w], .02 * w, .002, .062 * w, 6) })
  })
}
/** A gown down to the ankles, wider at the hem. */
export function gown(f: Forge, look: Paint, trim: Paint, { long = .4, w = 1, d = 1, flare = 1.5, torn = false }: { long?: number; w?: number; d?: number; flare?: number; torn?: boolean } = {}) {
  w *= STOUT; d *= DEEP
  const n = f.far > 1 ? 6 : 10, l = loose(look)
  f.on(HIPS)
  for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2, x = Math.cos(a) * .145 * d, z = Math.sin(a) * .172 * w, wide = .62 / n * 1.9 * w, low = wide * flare, end = long * (torn ? .82 + (k * 7 % 5) * .07 : 1)
    f.at([x, .03, z], [a, Math.atan2(.15 * (flare - 1) * 2 + .02, long), 0], () => {
      panel(f, l, [k % 2 ? .012 : 0, 0, 0], torn ? [[wide / 2, 0], [low / 2, -end], [low * .1, -end - .05], [-low * .2, -end + .02], [-low / 2, -end - .03], [-wide / 2, 0]] : [[wide / 2, 0], [low / 2, -end], [-low / 2, -end], [-wide / 2, 0]], .02)
      f.middle(() => { f.block(trim, [k % 2 ? .015 : .003, -end + .016, 0], [.026, .03, low * .98]) })
    })
  }
}
/** A fur over the shoulders. */
export function pelt(f: Forge, look: Paint, { w = 1, back = true }: { w?: number; back?: boolean } = {}) {
  f.on(CHEST); const n = f.far ? 7 : 12
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + .2, x = Math.cos(a) * .15, z = Math.sin(a) * .215 * w; f.ball(look, [x - .015, .29 + (k % 3) * .014, z], [.075, .062, .085], { round: 7, turn: [a, -.5, 0] }) }
  if (back) f.middle(() => { for (let k = 0; k < 3; k++) f.ball(look, [-.185 - k * .008, .2 - k * .08, 0], [.05, .085, (.17 - k * .035) * w], { round: 9 }) })
}
/** Across the chest, from the right shoulder to the left hip, with whatever is stuck to it. */
export function strap(f: Forge, look: Paint, stud: Paint, { w = 1, d = 1, flip = false }: { w?: number; d?: number; flip?: boolean } = {}) {
  w *= STOUT; d *= DEEP; const s = flip ? -1 : 1
  f.on(CHEST).at([0, .14, 0], [0, 0, .78 * s], () => { f.turned(look, [0, 0, 0], [[.172 * d, -.036], [.188 * d, -.03], [.188 * d, .03], [.172 * d, .036]], { wide: 1.32 * w / d, round: 18, crease: 1.4 }) })
  f.middle(() => { f.block(stud, [.194 * d, .14, 0], [.02, .07, .07], { edge: .3, turn: [0, 0, .78 * s] }) })
}
/** Teeth and little bones on a string. */
export function necklace(f: Forge, look: Paint, string: Paint = DARK) {
  f.middle(() => { f.on(CHEST).at([.03, .262, 0], [0, -.34, 0], () => { f.hoop(string, [0, 0, 0], .158, .008, { round: 14 }); for (let k = -3; k <= 3; k++) { const a = k * .3; f.rod(look, [Math.cos(a) * .165, -.004, Math.sin(a) * .165], .015, .002, .06 + (k ? 0 : .025), { round: 5, turn: [0, Math.PI - .2, 0] }) } }) })
}
/** Bony heads: `at` is where the middle of the skull is on the bone that is being worked on. */
export function skull(f: Forge, look: Paint, at: Vec, k = 1, eye?: Paint, turn: Vec = [0, 0, 0]) {
  f.at(at, turn, () => {
    f.ball(look, [0, .03 * k, 0], [.19 * k, .18 * k, .17 * k], { round: 13 }); f.block(look, [.09 * k, -.1 * k, 0], [.17 * k, .12 * k, .17 * k], { edge: .3, taper: [1.1, 1.15] })
    f.both(() => { f.ball(INK, [.158 * k, .02 * k, .07 * k], [.04 * k, .05 * k, .052 * k], { round: 9 }); if (eye) f.ball(eye, [.176 * k, .02 * k, .068 * k], [.022 * k, .02 * k, .024 * k], { round: 7 }); f.fine(() => { f.ball(look, [.1 * k, -.04 * k, .125 * k], [.07 * k, .035 * k, .04 * k], { round: 8 }) }) })
    f.fine(() => { f.block(INK, [.186 * k, -.045 * k, 0], [.02 * k, .04 * k, .03 * k], { taper: [1, .3] }); for (let i = -2; i <= 2; i++) f.block(INK, [.178 * k, -.11 * k, i * .032 * k], [.014 * k, .07 * k, .006 * k]) })
  })
}
/** A stiff brush of hair from brow to neck. */
export function mohawk(f: Forge, look: Paint, tall = .16) {
  f.on(HEAD); const l: Paint = { ...look, kind: look.kind }
  for (let k = 0; k < 7; k++) { const a = .5 + k * .3, r = .19; f.at([Math.cos(a) * r, .235 + Math.sin(a) * r, 0], [0, a - Math.PI / 2 - .25, 0], () => { f.plate(l, [0, 0, 0], [[.05, -.03], [.012, tall * (1.05 - Math.abs(k - 2.4) * .1)], [-.05, tall * .62], [-.06, -.03]], .05, { sharp: true }) }) }
}
/** A flag on somebody's back, so that everybody knows whom to follow. */
export function standard(f: Forge, cloth_: Paint, trim: Paint, top: () => void, { tall = 1.15, wide = .34, long = .5 }: { tall?: number; wide?: number; long?: number } = {}) {
  f.on(CHEST).rod(OAK, [-.23, -.12, 0], .02, .016, tall + .12, { round: 7 }); f.at([-.23, tall - .06, 0], [0, 0, 0], () => { f.at([0, 0, -wide * .62], [Math.PI / 2, 0, 0], () => { f.pipe(OAK, [0, 0, 0], .014, .014, wide * 1.24, 6) }) })
  f.hung(tall - .06, () => { panel(f, loose(cloth_), [-.23, tall - .07, 0], [[wide / 2, 0], [wide / 2, -long], [0, -long * .8], [-wide / 2, -long], [-wide / 2, 0]], .014); f.middle(() => { panel(f, loose(trim), [-.222, tall - .1, 0], [[wide * .4, 0], [wide * .4, -.03], [-wide * .4, -.03], [-wide * .4, 0]], .016); panel(f, loose(trim), [-.22, tall - .07 - long * .42, 0], star(4, wide * .24, wide * .08), .018) }) })
  f.at([-.23, tall, 0], [0, 0, 0], top)
}
export function tail(f: Forge, look: Paint, { long = .5, thick = .045, tuft }: { long?: number; thick?: number; tuft?: Paint } = {}) {
  f.on(HIPS).bent(look, [[-.12, -.02, 0], [-.12 - long * .4, -.12, .03], [-.12 - long * .8, -.02, .06], [-.12 - long, .16, .04]], [thick, thick * .8, thick * .55, thick * .3], { round: 7 }); if (tuft) f.ball(tuft, [-.12 - long, .19, .04], [.05, .07, .05], { round: 7 })
}
export function keg(f: Forge) {
  f.on(PROP).at([0, -.17, 0], () => {
    f.turned(OAK, [0, 0, 0], [[0, 0], [.155, 0], [.19, .1], [.2, .17], [.19, .24], [.155, .34], [0, .34]], { round: 16 }); for (const y of [.045, .12, .22, .295]) f.hoop(IRON, [0, y, 0], y > .1 && y < .25 ? .194 : .172, .015, { round: 16 })
    f.block(lamp(0xffa040), [.196, .17, 0], [.02, .1, .1], { edge: .2, turn: [0, 0, .78] }); f.fine(() => { f.block(INK, [.206, .17, 0], [.012, .055, .02]) })
    f.bent(LINEN, [[.02, .33, .03], [.03, .42, .05], [.08, .47, .02]], .012, { round: 5 }); f.ball(lamp(0xffc860), [.09, .485, .015], [.034, .04, .034], { round: 7 })
  })
}
export function drum(f: Forge, skin_: Paint, shell: Paint, rope: Paint) {
  f.on(CHEST).at([.34, -.12, 0], [0, .3, 0], () => { f.turned(shell, [0, -.13, 0], [[0, 0], [.2, 0], [.235, .06], [.24, .16], [.225, .24]], { round: 18 }); f.turned(skin_, [0, .1, 0], [[.232, 0], [.232, .015], [0, .022]], { round: 18 }); f.hoop(IRON, [0, .1, 0], .236, .018, { round: 18 }); f.middle(() => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, b = a + .39; f.bent(rope, [[Math.cos(a) * .245, .1, Math.sin(a) * .245], [Math.cos((a + b) / 2) * .25, 0, Math.sin((a + b) / 2) * .25], [Math.cos(b) * .215, -.11, Math.sin(b) * .215]], .01, { round: 4 }) } }) })
}
/** Bones instead of a body. */
export function bones(f: Forge, look: Paint) {
  f.on(HIPS).ball(look, [-.01, -.01, 0], [.09, .06, .15], { round: 10 }); f.rod(look, [-.03, 0, 0], .036, .032, .16, { round: 7 })
  f.on(CHEST).rod(look, [-.05, -.06, 0], .032, .034, .42, { round: 7 }); f.at([0, .05, 0], () => { for (let k = 0; k < 4; k++) f.turned(look, [0, k * .062, 0], [[.112 + k * .01, -.016], [.13 + k * .012, 0], [.112 + k * .01, .016]], { round: 14, wide: 1.34 + k * .06, crease: 1.4 }) }); f.block(look, [.125, .13, 0], [.03, .22, .045], { edge: .3 }); f.both(() => { f.rod(look, [.03, .285, .04], .02, .024, .22, { round: 6, turn: [0, 0, 1.45] }) })
  f.both(s => {
    f.on(ARM[s]).rod(look, [0, -A, 0], .024, .03, A, { round: 7 }); f.ball(look, [0, 0, 0], [.045, .045, .045], { round: 8 }); f.on(HAND[s]).ball(look, [0, 0, 0], [.036, .036, .036], { round: 7 }); f.rod(look, [.012, -F + .03, .01], .018, .02, F - .03, { round: 6 }); f.middle(() => { f.rod(look, [-.016, -F + .03, -.012], .014, .016, F - .03, { round: 6 }) }); f.ball(look, [0, -F, 0], [.046, .05, .042], { round: 8 })
    f.on(LEG[s]).rod(look, [0, -T, 0], .03, .036, T, { round: 7 }); f.ball(look, [0, 0, 0], [.05, .05, .05], { round: 8 }); f.on(SHIN[s]).ball(look, [.01, 0, 0], [.046, .044, .046], { round: 8 }); f.rod(look, [.008, -S, .012], .024, .028, S, { round: 7 }); f.middle(() => { f.rod(look, [-.02, -S, -.014], .014, .016, S, { round: 6 }) })
    f.on(FOOT[s]).ball(look, [.04, -K + .03, 0], [.1, .03, .052], { round: 8 })
  })
}
/** Lumps of stone with fire between them. */
export function boulder(f: Forge, look: Paint, at: Vec, size: Vec, seed: number, turn?: Vec) { f.rock(look, at, size, seed, { rough: .13, turn }) }
