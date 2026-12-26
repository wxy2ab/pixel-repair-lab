// What the castles share: ways through the gate, platforms for the gun, galleries of timber, and what grows on a tower with every level.
import { castleGun } from './castlegun'
import { links } from './toweryard'
import { BOWMAN, CROSSBOWMAN, GUNNER, SERGEANT } from './towercrew'
import { blackened, blend, FACING, hay, iron, type Mason, merlons, PI, type Paint, type Point2, prism, shade, type Spot2, stack, steel, type Vec, w } from './masonry'

/** Slabs of a paved way that runs ahead, worn and not quite level. */
export function paving(t: Mason, from: number, to: number, half: number, { rows = 3, y = 0, c = 0x8f887a }: { rows?: number; y?: number; c?: number } = {}) {
  const { f } = t, one = half * 2 / rows, many = Math.max(1, Math.round((to - from) / (one * 1.3) / (f.far ? 1.7 : 1))), long = (to - from) / many
  for (let k = 0; k < many; k++) for (let j = 0; j < rows; j++) { const q = k * 7 + j * 5, off = j % 2 ? long * .5 : 0, x = from + (k + .5) * long + off, cut = Math.min(to, x + long / 2) - (x - long / 2); f.block(w.rock(shade(c, .86 + .08 * (q % 4))), [x - long / 2 + cut / 2, y + .02 + .006 * (q % 3), (j - (rows - 1) / 2) * one], [cut * .97, .05, one * .96], { edge: 0 }) }
}

/** An armoured platform for the gun over the gate: corbels, a floor, a breastwork plated with iron that leaves the middle free. */
export function gunDeck(t: Mason, [x, y, z]: Vec, hx: number, hz: number, { open = .4, back = true, look = t.wall(.3) }: { open?: number; back?: boolean; look?: Paint } = {}) {
  const { f, lv } = t, plate = w.iron(0x6f6a62), gold = t.trim, wing = hz - open, step = .36
  stack(f, look, [x, y, z], [[hx - .16, hz - .12, -.42], [hx - .02, hz, -.14], [hx, hz + .02, 0]], { cap: false }); stack(f, t.boards, [x, y, z], [[hx - .04, hz - .04, -.02], [hx - .04, hz - .04, .015]])
  f.middle(() => { const n = Math.round(hz * 2 / .34); for (let k = 0; k <= n; k++) f.block(t.ashlar, [x + hx - .06, y - .24, z + (k / n * 2 - 1) * (hz - .1)], [.24, .24, .13], { edge: .1, taper: [1.5, 1], lean: [.04, 0] }) })
  // Shoulders of stone with plates bolted on, a low sill where the barrel looks out.
  f.block(look, [x + hx - .07, y + .09, z], [.14, .18, hz * 2], { edge: 0 }); for (const s of [-1, 1]) {
    const at = z + s * (open + wing / 2); f.block(look, [x + hx - .07, y + .28, at], [.15, .56, wing], { edge: .06 }); f.block(plate, [x + hx + .03, y + .25, at], [.06, .5, wing - .06], { edge: .16 }); f.block(gold, [x + hx - .05, y + .58, at], [.24, .06, wing + .04], { edge: .25 }); f.fine(() => { for (const v of [.08, .42]) for (const u of [-1, 1]) f.ball(steel, [x + hx + .065, y + v, at + u * (wing / 2 - .09)], [.018, .024, .024], { round: 5 }) })
    f.block(look, [x - .06, y + .11, z + (hz - .07) * s], [hx * 2 - .12, .22, .14], { edge: 0 }); merlons(f, look, [x - hx + .16, y + .21, z + (hz - .07) * s], [x + hx - .3, y + .21, z + (hz - .07) * s], { step, size: [.14, .26, .2], caps: lv > 2 ? gold : undefined })
  }
  if (back) f.middle(() => { for (const s of [-1, 1]) f.block(look, [x - hx + .07, y + .11, z + s * (hz - .3)], [.14, .22, .6], { edge: 0 }) })
  f.block(gold, [x + hx + .015, y - .03, z], [.05, .07, hz * 2 + .06], { edge: .2 }); return f
}
/** The gun and those who serve it. */
export function battery(t: Mason, [x, y, z]: Vec, hands: readonly Spot2[] = [[-.5, .62]]) {
  t.man(castleGun(t), [x, y, z], 'gun', { size: 1 }); hands.forEach(([a, b], k) => t.man(k % 2 ? SERGEANT : GUNNER, [x + a, y, z + b], 'load', { size: .95, yaw: b > 0 ? -.5 : .5 })); return t
}
export const bowman = (t: Mason, at: Vec, yaw = 0) => t.man(BOWMAN, at, 'shoot', { size: 1, yaw })
export const crossbowman = (t: Mason, at: Vec, yaw = 0) => t.man(CROSSBOWMAN, at, 'shoot', { size: 1, yaw })
export const guard = (t: Mason, at: Vec, yaw = 0) => t.man(SERGEANT, at, 'watch', { size: 1, yaw })

/** A gallery of timber that hangs outside the top of a wall, for whoever wants to pour something down. Its outer side is on the right of
 *  whoever walks from `a` to `b`, as with a curtain. */
export function hoarding(t: Mason, [ax, az]: Spot2, [bx, bz]: Spot2, y: number, { out = .4, high = .6, look = t.red, thick = .2 }: { out?: number; high?: number; look?: Paint; thick?: number } = {}) {
  const { f } = t, long = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(long / .55)), wood = t.timber(.9), post = t.boards
  return f.at([(ax + bx) / 2, y, (az + bz) / 2], [Math.atan2(bz - az, bx - ax), 0, 0], () => {
    f.block(t.beamwood(.85), [0, -.03, thick + out / 2 - .04], [long, .06, out + .06], { edge: 0 }); const many = f.far ? 1 : Math.round(long / .2)
    for (let k = 0; k < many; k++) f.block(t.timber(.84 + .08 * (k * 5 % 4)), [((k + .5) / many - .5) * long, high * .29, thick + out], [long / many * .96, high * .58, .045], { edge: 0 })
    f.block(post, [0, high * .6, thick + out + .01], [long + .04, .07, .08], { edge: 0 }); f.block(post, [0, high + .01, thick + out], [long + .04, .07, .08], { edge: 0 })
    for (let k = 0; k <= n; k++) { const u = (k / n - .5) * (long - .06); f.block(post, [u, high / 2, thick + out], [.07, high, .085], { edge: 0 }); f.middle(() => t.beam(post, [u, -.42, thick - .02], [u, -.05, thick + out - .05], .07, { edge: 0 })) }
    for (const s of [-1, 1]) f.block(wood, [s * long / 2, high * .3, thick + out / 2], [.045, high * .6, out], { edge: 0 })
    const slope = Math.atan2(.26, out + .3); f.block(look, [0, high + .15, thick + out / 2 + .01], [long + .2, .06, (out + .34) / Math.cos(slope)], { edge: .2, turn: [0, 0, slope] })
  })
}

export interface Eight { look?: Paint; foot?: Paint; batter?: number; bands?: readonly number[]; gold?: readonly number[]; slits?: readonly (readonly [face: number, up: number])[]; teeth?: boolean; rim?: number; deck?: number; caps?: Paint }
/** A tower with eight faces, sharper and more warlike than a round one. Its first face looks ahead. */
export function eightTower(t: Mason, spot: Vec, r: number, high: number, { look = t.wall(.32), foot = t.wall(.4, .8), batter = .2, bands = [], gold = [], slits = [], teeth = true, rim = .32, deck = 1.16, caps }: Eight = {}, work?: (t: Mason) => void) {
  t.part({ at: spot }, f => {
    const at = (y: number) => r * (1.03 - .08 * y / high), ring = (paint: Paint, y: number, h: number, out: number) => prism(f, paint, [0, y, 0], 8, f.far ? [[at(y) + out, -h / 2], [at(y) + out, h / 2]] : [[at(y), -h / 2 - out], [at(y) + out, -h / 2], [at(y) + out, h / 2], [at(y), h / 2 + out]], { cap: false })
    prism(f, foot, [0, 0, 0], 8, [[r * (1 + batter), 0], [r * (1 + batter * .85), .16], [r * 1.03, Math.min(.9, high * .3)]], { cap: false }); prism(f, look, [0, 0, 0], 8, [[r * 1.03, Math.min(.88, high * .29)], [at(high), high - .1]], { cap: false })
    for (const y of bands) ring(t.ashlar, y, .07, .035); for (const y of gold) ring(t.trim, y, .09, .03); for (const [k, up] of slits) f.at([0, 0, 0], [k * PI / 4, 0, 0], () => t.slit([at(up) + .005, up, 0], 0))
    if (teeth) t.deck(high, r * deck, { look, many: 8, sides: 8, high: rim, wall: .12, caps, corbels: 16, under: .3 }); work?.(t)
  }); return t
}
/** Dressed stones at the corner of a house, long and short by turns. `sx` and `sz` say which corner. */
export function quoins(t: Mason, [x, y, z]: Vec, sx: number, sz: number, high: number, { size = .3, look = t.ashlar, lean = 0 }: { size?: number; look?: Paint; lean?: number } = {}) {
  const { f } = t; return f.middle(() => { const n = Math.round(high / size / (f.far ? 2 : 1)); for (let k = 0; k < n; k++) { const long = k % 2, a = long ? .3 : .17, b = long ? .17 : .3, in_ = lean * (k + .5) / n; f.block(look, [x - sx * (a / 2 - .025 + in_), y + (k + .5) * high / n, z - sz * (b / 2 - .025 + in_)], [a, high / n * (f.far ? .5 : .94), b], { edge: 0 }) } })
}
/** A course of stone around a house. */
export const course = (t: Mason, spot: Vec, hx: number, hz: number, { look = t.ashlar, out = .05, high = .1 }: { look?: Paint; out?: number; high?: number } = {}) => stack(t.f, look, spot, [[hx, hz, -high * .9], [hx + out, hz + out, -high * .3], [hx + out, hz + out, high * .4], [hx, hz, high * .6]], { cap: false })

/** What grows on a tower when it becomes a watchtower: a narrower storey, a roof around it, a gallery of light and a roof over that. Told
 *  from the axis of the tower. Gives back how high it stands. */
export function watchtop(t: Mason, y: number, r: number, { high = .85, roof = .8, flag = .5, look = t.drum(.28), tiles, light = true, turn = 2.5, windows = 4 }: { high?: number; roof?: number; flag?: number; look?: Paint; tiles?: Paint; light?: boolean; turn?: number; windows?: number } = {}) {
  const { f } = t, top = y + high; f.turned(look, [0, y, 0], [[r * 1.04, 0], [r, .1], [r * .96, high]], { round: 16, crease: 2 })
  f.around(windows, r * .985, ([x, , z], a) => t.light_([x, y + .2, z], a, r * .36, high * .4, { sill: false }), .5)
  t.skirt([0, top - .1, 0], r + .24, r * .84, .32, { look: tiles }); const g = top + .16
  if (light) t.gallery(g, r * .82, .56, { sides: 6, size: .9 }); else f.turned(look, [0, g - .05, 0], [[r * .82, 0], [r * .8, .5]], { round: 14, crease: 2 })
  t.cone([0, g + (light ? .58 : .42), 0], r * 1.12, roof, { look: tiles }); const tip = g + (light ? .58 : .42) + roof
  if (flag) t.flag([0, tip + .05, 0], flag, { long: .56, wide: .26, turn }); return tip + flag
}

/** The top of the great tower: a machicolated deck with four little turrets, a lantern of tall windows, and the crown with its blue
 *  fire. Told from the axis of the tower. */
export function kingtop(t: Mason, y: number, r: number, { high = .95, crown = 1, sides = 8, turrets = 4 }: { high?: number; crown?: number; sides?: number; turrets?: number } = {}) {
  const { f } = t, look = t.wall(.26), q = r * .72
  if (turrets) f.around(turrets, r * 1.08, ([x, , z], a) => { f.turned(t.drum(.2), [x, y - .3, z], [[.03, -.24], [.13, 0], [.13, .62], [.16, .66], [.16, .74]], { round: 9, crease: .8 }); f.turned(t.slates(.1), [x, y + .43, z], [[.19, -.02], [.1, .16], [.012, .46]], { round: 9, crease: .9 }); f.middle(() => f.ball(t.trim, [x, y + .9, z], [.03, .04, .03], { round: 6 })) }, .5)
  prism(f, look, [0, y, 0], sides, [[q, 0], [q, .1], [q * .94, .14], [q * .94, high - .16], [q * 1.12, high - .04], [q * 1.12, high]]); f.around(sides, q * .945, ([x, , z], a) => t.light_([x, y + .2, z], a, q * .44, high * .52, { sill: false }))
  f.middle(() => f.around(sides, q * 1.03, ([x, , z], a) => f.block(t.ashlar, [x, y + high * .5, z], [.09, high * .84, .11], { edge: .1, turn: [a, 0, 0] }), .5)); prism(f, t.trim, [0, y + high, 0], sides, [[q * 1.1, 0], [q * 1.17, .02], [q * 1.17, .08], [q * 1.02, .1]])
  t.beacon(y + high + .1, q * 1.02 * crown, { points: 8, high: .46 * crown }); return y + high + 1.1 * crown
}

/** A shed of thatch that leans on a wall, with hay and whatever else has to stay dry. `yaw` is the way it looks. */
export function leanTo(t: Mason, spot: Vec, yaw: number, [long, high, deep]: Vec, { look = w.thatch(0xa28a55), load = true }: { look?: Paint; load?: boolean } = {}) {
  const { f } = t; return f.at(spot, [yaw, 0, 0], () => {
    for (const s of [-1, 0, 1]) f.block(t.boards, [0, high * .5, s * (long / 2 - .05)], [.075, high, .075], { edge: 0 }); f.block(t.boards, [0, high, 0], [.08, .08, long + .06], { edge: 0 }); const a = Math.atan2(.3, deep); f.block(look, [-deep / 2 + .04, high + .2, 0], [deep / Math.cos(a) + .22, .1, long + .2], { edge: .25, turn: [0, -a, 0] })
    if (load) { f.ball(hay, [-deep * .55, .16, -long * .22], [deep * .42, .26, long * .25], { round: 9 }); f.middle(() => { f.block(hay, [-deep * .5, .15, long * .2], [.34, .28, .46], { edge: .16 }); f.block(hay, [-deep * .56, .4, long * .22], [.3, .22, .4], { edge: .16, turn: [.3, 0, 0] }) }) }
  })
}
/** Targets, spears in a rack, and other things soldiers leave standing about. */
export function rack(t: Mason, spot: Vec, yaw: number, many = 5) {
  const { f } = t; return f.at(spot, [yaw, 0, 0], () => { const long = many * .11; for (const y of [.2, .52]) f.block(t.boards, [0, y, 0], [.05, .05, long + .1], { edge: 0 }); for (const s of [-1, 1]) f.block(t.boards, [0, .32, s * (long / 2 + .04)], [.06, .64, .06], { edge: 0 }); f.middle(() => { for (let k = 0; k < many; k++) { const z = (k + .5) / many * long - long / 2; f.rod(w.pole(0x7a674e), [.04, 0, z], .014, .012, .95, { round: 5, turn: [0, .1, 0] }); f.gem(steel, [-.055, .94, z], .026, .15, { sides: 4, foot: .3 }) } }) })
}
export function butt(t: Mason, spot: Vec, yaw: number, s = 1) {
  const { f } = t; return f.at(spot, [yaw, 0, 0], () => { for (const q of [-1, 1]) t.beam(t.boards, [-.1 * s, 0, .2 * s * q], [.02 * s, .8 * s, .06 * s * q], .05 * s, { edge: 0 }); t.beam(t.boards, [-.4 * s, 0, 0], [-.02 * s, .7 * s, 0], .05 * s, { edge: 0 }); for (const [r, c, x] of [[.27, 0xb09a62, 0], [.19, 0xcbbf9f, .035], [.12, 0x7a4f45, .05], [.05, 0xcbbf9f, .06]]) f.turned(w.plain(c), [x * s, .52 * s, 0], [[r * s, -.03], [r * s, .02], [0, .025]], { round: 14, turn: [0, -PI / 2 + .12, 0] }); f.fine(() => { for (const [a, b] of [[.03, .05], [-.06, -.02]]) f.pipe(w.pole(0x7a674e), [.06 * s, (.52 + a) * s, b * s], .008, .008, .3 * s, 4) }) })
}
/** Two chains that hold a bridge or a canopy. */
export function chains(t: Mason, from: Vec, to: Vec) { const { f } = t; for (const q of [-1, 1]) links(f, blackened, [from[0], from[1], from[2] * q], [to[0], to[1], to[2] * q], .05, .085) }
/** A great shield of arms over a gate, with crossed spears behind it. */
export function crest(t: Mason, [x, y, z]: Vec, s = 1) { const { f } = t; f.middle(() => { for (const q of [-1, 1]) f.at([x + .01, y, z], [0, 0, .75 * q], () => { f.rod(t.beamwood(.9), [0, -.5 * s, 0], .02 * s, .02 * s, 1.0 * s, { round: 5 }); f.gem(t.bright, [0, .48 * s, 0], .045 * s, .2 * s, { sides: 4, foot: .3 }) }) }); return t.arms([x + .05, y, z], s) }
export { blend, FACING, iron, type Point2 }
