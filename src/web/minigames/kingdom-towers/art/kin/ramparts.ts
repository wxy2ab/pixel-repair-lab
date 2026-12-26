// Walls and footings, and what the engineers throw across a road in the middle of a battle. A barrier runs along z and faces the enemy
// at +x. Its stones and timbers go one after the other: what is on rank 3 falls first, the pieces without a rank stand to the end.
import type { Kin } from '../kin'
import { chance } from '../smith'
import { bronze, built, charred, CLOTH_BLUE, type Colours, cord, dirt, FACING, FIELDSTONE, iron, kick, type Mason, PI, shade, SLATE_BLUE, soot, stack, steel, tooth, type Vec, w } from './masonry'

const STONE: Colours = { roof: SLATE_BLUE, cloth: CLOTH_BLUE, trim: 0xa88c55, glow: 0xffc47a, wall: 0x928a7d, wood: 0x655a4c }

// ---- the wings of a castle ------------------------------------------------------------------------------------------------------------
/** Four metres of wall. Whatever runs through it is exactly as long, so that one follows the other without a seam. */
const greatwall = built('greatwall', STONE, t => {
  const { f } = t, walk = 4.42, roll = chance(77)
  f.plate(t.wall(.5, .82), [0, 0, 0], [[-1.06, 0], [1.1, 0], [1.03, .42], [.86, 1.24], [-.88, 1.24], [-1, .42]], 4, { edge: 0 })
  f.plate(t.wall(.36), [0, 0, 0], [[-.84, 1.2], [.82, 1.2], [.76, 3.98], [.9, 4.16], [.9, 4.74], [.68, 4.74], [.68, walk], [-.64, walk], [-.64, 4.68], [-.8, 4.68], [-.8, 4.1], [-.78, 3.98]], 4, { edge: 0 })
  f.block(t.ashlar, [.03, 1.25, 0], [1.76, .1, 4], { edge: 0 }); f.middle(() => { f.block(t.ashlar, [.02, 4.17, 0], [1.84, .08, 4], { edge: 0 }); f.block(t.coarse, [.02, walk + .008, 0], [1.3, .02, 4], { edge: 0 }) })
  for (const z of [-1.5, -.5, .5, 1.5]) { f.block(t.wall(.34, 1.04), [.79, 4.94, z], [.24, .44, .58], { edge: .1 }); f.middle(() => f.block(t.ashlar, [.79, 5.17, z], [.3, .055, .64], { edge: .25 })); f.fine(() => f.block(soot, [.905, 4.93, z], [.02, .26, .045], { edge: 0 })) }
  f.middle(() => { for (let k = 0; k < 10; k++) f.block(t.coarse, [.86, 4.02, (k + .5) * .4 - 2], [.16, .24, .13], { edge: 0, taper: [1.5, 1], lean: [.03, 0] }) })
  // A buttress every four metres, and spouts for the rain that falls on the walk.
  f.plate(t.wall(.38, .93), [0, 0, 0], [[.7, 0], [1.42, 0], [1.36, 1.2], [1.24, 1.42], [1.16, 2.7], [.94, 3.2], [.7, 3.3]], .66, { edge: 0 }); f.middle(() => { f.block(t.ashlar, [1.24, 1.28, 0], [.34, .1, .74], { edge: .2 }); f.block(t.ashlar, [1.02, 2.98, 0], [.36, .08, .74], { edge: .2, turn: [0, -1.14, 0] }) })
  f.middle(() => { for (const z of [-1, 1]) f.block(t.coarse, [1.04, 3.72, z], [.52, .13, .15], { edge: .2, taper: [.96, .5], turn: [0, -.12, 0] }) })
  t.slit([.795, 2.5, -1.12], 0, .56, .07); f.sorts([2, 3], () => t.slit([.795, 2.5, 1.12], 0, .56, .07))
  f.fine(() => { for (let k = 0; k < 13; k++) { const s = .17 + roll() * .13, y = 1.5 + roll() * 2.3, z = (roll() - .5) * 3.5; if (Math.abs(z) > .45) f.block(t.wall(.7, .74 + roll() * .5), [.82 - (y - 1.2) * .022, y, z], [.04, s * .8, s * 1.6], { edge: 0 }) } })
  // Behind it, arches that spare stone.
  f.middle(() => { for (const z of [-1, 1]) { f.fine(() => t.voussoirs([-.84, 1.24, z], 1.34, 2.36, { yaw: PI, size: .2, deep: .14, key: false, edge: 0 })); f.plate(t.wall(.36, .66), [-.8, 1.24, z], [[-.66, 0], [.66, 0], [.66, 1.7], [.47, 2.15], [0, 2.36], [-.47, 2.15], [-.66, 1.7]], .06, { turn: FACING, edge: 0 }) } })
  f.sorts([0, 2], () => { t.ivy([.88, .9, -1.35], 0, 1.15, 2.5, 5); t.barrel([-.3, walk + .02, 1.2], .15, .36) }); f.sorts([1, 3], () => { t.ivy([.9, .6, 1.36], 0, .9, 1.9, 9); f.middle(() => t.crate([-.36, walk + .02, -.9], [.34, .26, .42], .2)) })
  f.sorts([0, 1, 4], () => { f.middle(() => { t.hanging([.8, 3.62, 1.12], 0, .44, .98) }) }); f.sorts([2, 4], () => t.brazier([.1, walk, -.1], .15, .3))
  t.rubble([[1.3, -1.7], [1.24, 1.05], [1.48, .5], [1.22, 1.8]], .22, 3)
})
const walltower = built('walltower', STONE, t => {
  const { f } = t, walk = 4.42
  f.turned(t.drum(.5, .82), [0, 0, 0], [[1.52, 0], [1.44, .4], [1.27, 1.24]], { round: 26, crease: 2 }); f.turned(t.drum(.36), [0, 0, 0], [[1.25, 1.2], [1.17, 4.2], [1.17, 5.14]], { round: 26, crease: 2 })
  f.hoop(t.ashlar, [0, 1.25, 0], 1.27, .05, { round: 26, tall: 1.1 }); f.hoop(t.ashlar, [0, 4.16, 0], 1.19, .045, { round: 26, tall: 1.1 })
  for (const [yaw, up] of [[0, 2.5], [.95, 3.2], [-.95, 3.2], [2.3, 2.7], [-2.3, 2.7]] as const) f.at([0, up, 0], [yaw, 0, 0], () => t.slit([1.215 - (up - 2.5) * .02, 0, 0], 0, .56, .07))
  for (const s of [-1, 1]) t.door([-.1, walk, 1.13 * s], PI / 2 * s, .48, .66, { frame: t.ashlar })
  // A gallery of timber around its head, on beams that go right through the wall.
  const low = 5.2, r = 1.42, n = f.far > 1 ? 8 : 14
  f.middle(() => f.around(n, 1.2, ([x, , z], a) => f.at([x, low - .07, z], [a, 0, 0], () => { f.block(t.boards, [.06, 0, 0], [.5, .1, .1], { edge: 0 }); f.block(t.boards, [.1, -.19, 0], [.3, .07, .07], { edge: 0, turn: [0, .85, 0] }) })))
  f.turned(w.pole(shade(STONE.wood, .8)), [0, low, 0], [[1.1, -.03], [r + .06, -.03], [r + .06, .03], [r - .1, .03]], { round: 24 })
  f.turned(w.wood(shade(STONE.wood, .96)), [0, low, 0], [[r, 0], [r - .01, .34]], { round: 24, crease: 2 }); f.turned(soot, [0, low, 0], [[r - .2, .3], [r - .2, .8]], { round: 14, crease: 2 }); f.turned(w.wood(shade(STONE.wood, .9)), [0, low, 0], [[r - .01, .56], [r - .02, .8]], { round: 24, crease: 2 })
  f.around(f.far > 1 ? 8 : 14, r, ([x, , z], a) => f.block(t.boards, [x, low + .4, z], [.09, .82, .1], { edge: 0, turn: [a, 0, 0] })); f.middle(() => { for (const y of [.02, .35, .56]) f.hoop(t.boards, [0, low + y, 0], r + .03, .028, { round: 24 }) })
  t.cone([0, low + .8, 0], r + .1, 1.42, { round: 24, bell: .1 }); t.flag([0, 7.5, 0], .62, { long: .7, wide: .28, look: w.silk(CLOTH_BLUE) })
  f.at([0, 0, 0], [.42, 0, 0], () => t.ivy([1.235, .8, 0], 0, 1.1, 2.6, 3, { bend: 1.235 })); for (const z of [-1, 1]) t.lantern([1.12, 4.4, .42 * z], .36 * z, 1.2); t.rubble([[1.5, .5], [1.42, -.66], [.8, 1.44], [.6, -1.5], [-1.4, .6]], .22, 8)
})

// ---- where a tower will stand -------------------------------------------------------------------------------------------------------------
/** The footing itself: old dressed stones in a ring, filled with earth and gravel. `broken` ones have sunk, split and gone missing. */
function footing(t: Mason, broken: boolean) {
  const { f } = t, n = 10, roll = chance(broken ? 91 : 17), earth = w.rock(broken ? 0x564c43 : 0x877a66); f.turned(earth, [0, 0, 0], [[1.22, 0], [1.08, .06], [.8, .08]], { round: 15, crease: 2 })
  if (f.far) f.turned(w.rock(STONE.wall), [0, 0, 0], [[1.1, 0], [1.08, broken ? .16 : .24], [.86, broken ? .16 : .25], [.84, .1]], { round: 18 })
  else for (let k = 0; k < n; k++) { const a = (k + .12 * roll()) / n * PI * 2, by = .84 + roll() * .3; if (broken && k % 5 === 2) continue; f.at([Math.cos(a) * (.97 + (broken ? roll() * .12 : 0)), 0, Math.sin(a) * .97], [a + (broken ? (roll() - .5) * .5 : 0), 0, broken ? (roll() - .5) * .4 : (roll() - .5) * .03], () => tooth(f, w.rock(shade(STONE.wall, by * (broken ? .84 : 1))), [0, (broken ? -.06 : 0) + roll() * .012, 0], [.25, .238, PI * 1.9 / n * (broken ? .5 + roll() * .45 : .9 + roll() * .07)], { cut: .035 })) }
  f.turned(earth, [0, 0, 0], [[.88, .1], [.87, broken ? .14 : .222], [.5, broken ? .12 : .24], [0, broken ? .09 : .245]], { round: 12, crease: 2 })
}
const pad = built('pad', STONE, t => {
  const { f } = t; footing(t, false)
  f.middle(() => f.turned(w.rock(0x988d79), [.06, 0, -.05], [[.62, .222], [.46, .25], [0, .254]], { round: 9, crease: 2 }))
  // Four broad stones tell the masons where the corners will be.
  f.around(4, 1.0, ([x, , z], a) => tooth(f, w.rock(shade(STONE.wall, 1.12)), [x, 0, z], [.36, .283, .4], { yaw: a, cut: .04 }), .5)
  f.fine(() => { for (const [x, z, s, k] of [[1.2, .42, .1, 1], [-.5, 1.18, .09, 3]]) f.rock(w.rock(shade(STONE.wall, .92)), [x, .04, z], [s, s * .7, s * .85], k, { fine: 0 }) })
  // What the builders have left ready. All of it goes when a tower stands here.
  f.rank(1, () => {
    f.at([-.98, .2, .06], [.1, 0, .05], () => { f.block(t.boards, [0, .28, 0], [.075, .66, .075], { edge: 0 }); f.plate(w.wood(0x94805f), [.045, .34, 0], [[-.29, 0], [.24, -.01], [.33, .13], [.25, .27], [-.28, .26]], .045, { turn: FACING, edge: .12 }); f.fine(() => { f.block(w.plain(0x3a2e24), [.072, .46, -.05], [.014, .18, .035], { edge: 0, turn: [0, 0, .7] }); f.block(w.plain(0x3a2e24), [.072, .52, .005], [.016, .065, .14], { edge: 0, turn: [0, 0, .7] }) }) })
    f.middle(() => { for (const [x, z, a, k] of [[.24, .6, .1, 0], [.18, .74, .04, 1], [.22, .67, .16, 2]]) f.block(w.pole(shade(STONE.wood, 1.05 + k * .14)), [x, .268 + (k === 2 ? .035 : 0), z], [.84, .034, .12], { edge: 0, turn: [a, 0, 0] }) })
    f.fine(() => { f.hoop(cord, [-.44, .28, .5], .115, .036, { round: 8 }); f.block(w.rock(shade(STONE.wall, 1.1)), [-.36, .33, -.55], [.24, .16, .32], { edge: .14, turn: [.4, 0, 0] }) })
  })
})
const ruinpad = built('ruinpad', STONE, t => {
  const { f } = t; footing(t, true)
  // Ash in the middle, beams that did not burn through, the stump of the signpost.
  f.turned(w.rock(0x38322d), [-.05, 0, .1], [[.62, .1], [.4, .135], [0, .13]], { round: 10, crease: 2 })
  f.middle(() => { for (const [x, z, a, l, q] of [[.22, .3, .7, 1, .1], [-.3, -.2, 2.2, .8, .16], [.35, -.42, 2.9, .6, -.06]]) f.block(charred, [x, .19, z], [l, .085, .1], { edge: .12, turn: [a, q, .2] }) }); t.log([-.98, .05, .06], [-.93, .34, .1], .045, { tip: .1, look: w.wood(0x4c3f34), cut: 0x4c3f34, round: 6 })
  f.fine(() => { for (const [x, z, s, k] of [[.62, -.4, .15, 1], [-.55, .5, .12, 2], [.05, -.75, .11, 3], [1.2, .2, .13, 4], [-1.12, -.5, .14, 5], [.3, .08, .09, 6]]) f.rock(w.rock(shade(STONE.wall, .72 + k * .05)), [x, .13, z], [s, s * .7, s * .85], k, { fine: 0 }) })
  for (const [k, [x, z]] of [[.94, .62], [-.36, 1], [-.9, -.3], [.3, -1.04], [1.1, -.3]].entries()) t.weeds([x, .06, z], 6, .24, k + 2)
})

// ---- barriers ---------------------------------------------------------------------------------------------------------------------------
const barricade = built('barricade', STONE, t => {
  const { f } = t, roll = chance(41), cut = 0x9c8560, logs = w.pole(0x64584a)
  // The pales stand in a bank of earth, bound to two long logs.
  f.turned(dirt, [.02, 0, 0], [[.52, 0], [.42, .09], [.26, .17], [0, .2]], { round: 18, wide: 2.7, crease: 2 }); t.rubble([[.42, -.8], [.5, .2], [-.38, .7], [.4, .92], [-.44, -.4]], .13, 4)
  for (let k = 0; k < 11; k++) {
    const z = (k - 5) * .232, high = .88 + roll() * .24, lean = (roll() - .5) * .1, short = [3, 6, 10].includes(k), look = w.wood(k % 3 ? 0x544a3f : 0x62574a), r = .098 + roll() * .014, pale = (x: number, to: number, tip: number) => t.log([0, .02, z], [x, high * to, z + lean * to], r, { tip, cut, look })
    if (short) pale(.03, .5, .06); else if (k === 1 || k === 8) pale(k === 1 ? .3 : -.24, .82, .13); else f.rank([1, 0, 2, 0, 1, 3, 0, 1, 0, 3, 0][k], () => pale(.05, 1, .2))
  }
  t.across(g => { g.rank(2, () => t.log([-1.34, .76, -.13], [1.3, .72, -.13], .07, { look: logs })); t.log([-1.3, .38, -.14], [1.34, .34, -.14], .078, { look: w.pole(0x574d42) }) })
  f.fine(() => { for (const z of [-1.05, -.35, .58]) { f.hoop(cord, [.075, .36, z], .125, .018, { round: 8, turn: [0, 0, PI / 2] }); f.rank(2, () => f.hoop(cord, [.09, .745, z + .1], .12, .018, { round: 8, turn: [0, 0, PI / 2] })) } })
  // Long stakes for whoever comes running.
  for (const [k, z] of [-1.12, -.58, -.02, .5, 1.06].entries()) f.rank([2, 1, 3, 1, 3][k], () => t.log([-.3, .2, z - .06], [1.02 + .1 * (k % 2), .8 + .07 * (k % 3), z + .08 * (k % 2 ? 1 : -1)], .062, { tip: .26, cut, look: logs }))
  t.log([.62, .06, -.3], [1.0, .08, 0], .06, { look: logs }); for (const [k, z] of [-.8, .78].entries()) f.rank(k ? 1 : 2, () => t.log([-.8, .04, z], [-.06, k ? .4 : .74, z], .06, { look: w.pole(0x574d42) }))
  // A basket full of stones at one end, a wheel somebody had no use for any more.
  f.at([.32, .05, -1.02], () => { f.turned(w.thatch(0x82704f), [0, 0, 0], [[.2, 0], [.24, .24], [.225, .46]], { round: 12, crease: 2 }); f.fine(() => { for (const y of [.1, .23, .36, .45]) f.hoop(w.plain(0x65573f), [0, y, 0], .232 + .012 * Math.sin(y * 7), .017, { round: 12 }) }); for (const [a, b, c] of [[0, .48, .06], [.1, .47, -.08], [-.1, .46, -.03]]) f.rock(w.rock(FIELDSTONE), [a, b, c], [.11, .08, .1], a * 30 + 4, { fine: 0 }) })
  f.rank(3, () => f.at([.36, .36, .84], [.12, 0, 0], () => f.at([0, 0, 0], [PI / 2, 0, -.34], () => t.wheel(w.pole(0x6e604e), [0, 0, 0], .3, 8, .034))))
  for (const [k, [x, z]] of [[.5, .5], [-.5, .1], [.46, -.42]].entries()) t.weeds([x, .02, z], 5, .2, k + 5)
})
const spikes = built('spikes', STONE, t => {
  const { f } = t, dark = iron, roll = chance(5), rusty = w.metal(0x8b8f92, 0xb9bec2)
  f.turned(dirt, [0, 0, 0], [[1.12, 0], [.98, .035], [0, .05]], { round: 14, crease: 2 })
  for (let k = 0; k < 7; k++) { const z = (k - 3) * .235, at = [1, 0, 3, 0, 2, 0, 1][k], look = w.pole(shade(STONE.wood, .78 + roll() * .44)), plank = (long: number, x = 0, turn = 0) => f.block(look, [x, .09 + roll() * .012, z], [long, .07, .215], { edge: .12, turn: [turn, 0, 0] }); if (!at) plank(1.66); else { f.rank(at, () => plank(1.66)); if (k === 6) f.at([0, -.03, 0], () => plank(.6, -.5, .12)) } }
  t.across(g => { for (const s of [-1, 1]) g.block(t.beamwood(.72), [0, .11, .84 * s], [1.86, .15, .14], { edge: .14 }) }); for (const s of [-1, 1]) f.block(t.beamwood(.78), [0, .11, .84 * s], [1.6, .15, .14], { edge: .14 })
  f.middle(() => { for (const s of [-1, 1]) for (const q of [-1, 1]) { f.block(dark, [.84 * s, .115, .84 * q], [.2, .17, .2], { edge: .16 }); f.fine(() => f.gem(dark, [.84 * s, .19, .84 * q], .05, .05, { sides: 4, foot: .1 })) } })
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = (i - 1.5) * .42 + (j % 2 ? .07 : -.07), z = (j - 1.5) * .42, k = i * 4 + j, at = [3, 1, 2, 0, 1, 3, 0, 2, 2, 0, 3, 1, 1, 2, 1, 3][k], one = () => f.at([x, .12, z], [k * 2.1, 0, at ? (k % 3 - 1) * .07 : k % 3 ? .34 : -.4], () => { f.gem(rusty, [0, 0, 0], .06, .44 - .05 * (k % 3), { sides: f.far ? 4 : 5, foot: .05, tip: .93 }); f.fine(() => f.gem(dark, [0, -.01, 0], .1, .07, { sides: 5, foot: .2 })) })
    if (at) f.rank(at, one); else one()
  }
  f.middle(() => { for (const [x, z, a] of [[1.08, .4, 0], [1.04, -.55, 1], [-1.06, .1, 2]]) f.at([x, .07, z], [a, 0, 0], () => { for (const d of [[0, .12, 0], [.1, -.05, .02], [-.05, -.05, .1], [-.05, -.05, -.1]] as Vec[]) t.log([0, 0, 0], d, .015, { tip: .09, look: steel, cut: 0x9aa1ab, round: 4 }) }) })
})
/** Which stones of a wall go first: those at the top, and those above the breach near its middle. */
const falling = (rows: number, breach = .2, seed = 3) => (row: number, u: number, k: number) => { const high = (row + .5) / rows, hole = Math.abs(u - breach) * 1.15, v = high * 1.15 - hole * .72 + (((k * 7 + row * 5 + seed) % 5) / 5 - .4) * .26; return v > .62 ? 3 : v > .4 ? 2 : v > .16 ? 1 : 0 }
const heap = (t: Mason, spots: readonly (readonly [number, number, number])[], seed: number) => spots.forEach(([x, z, s], k) => (t.f.far < 2 || k % 2 === 0) && t.f.rock(w.rock(shade(STONE.wall, .76 + .09 * (k * 3 % 5))), [x, s * .38, z], [s, s * .74, s * .9], seed + k * 3, { fine: 0, rough: .16, turn: [k * 1.3, 0, 0] }))
const stonewall = built('stonewall', STONE, t => {
  const { f } = t; t.ashlars([0, 0, 0], 1.34, .2, .7, 1, 5, { look: shade(STONE.wall, .84), seed: 7 }); t.ashlars([0, .19, 0], 1.28, .96, .56, 4, 5, { rank: falling(4), seed: 2, batter: .08 })
  f.rank(3, () => { for (let k = 0; k < 4; k++) f.block(t.ashlar, [0, 1.165, (k - 1.5) * .655], [.62, .06, .645], { edge: .2 }); for (const [k, z] of [-1.06, -.36, .36, 1.06].entries()) { f.block(w.rock(shade(STONE.wall, 1.02 + .05 * (k % 2))), [.1, 1.31, z], [.38, .26, .42], { edge: .12 }); f.block(t.ashlar, [.1, 1.455, z], [.44, .05, .48], { edge: .25 }) } })
  // Timbers that shore it up from behind.
  for (const [k, z] of [-.78, .62].entries()) f.rank(k ? 1 : 2, () => { f.block(t.boards, [-.32, .62, z], [.06, .9, .16], { edge: .1 }); t.beam(t.timber(.9), [-.86, .06, z], [-.32, .92, z], .11) })
  heap(t, [[.5, .3, .17], [.46, .72, .12], [.58, -.05, .12], [-.42, .28, .16], [-.5, -.1, .11], [.44, -.94, .1], [.02, .3, .22], [.42, 1.22, .13]], 11)
  for (const [k, [x, z]] of [[.4, -.5], [.44, 1], [-.42, -1.1], [.38, .5], [-.4, .9]].entries()) t.weeds([x, 0, z], 6, .22, k + 9)
})
/** The gun of a barrier or of a castle's gate: a barrel on a swivel. It turns with the aim and runs back when it fires. */
export function swivel(t: Mason, y: number, s = 1, { twin = false, shield = true, x = 0 }: { twin?: boolean; shield?: boolean; x?: number } = {}) {
  const dark = iron
  t.part({ at: [x, y, 0], head: true }, f => {
    f.turned(dark, [0, 0, 0], [[.3 * s, -.02], [.3 * s, .05 * s], [.16 * s, .09 * s], [.13 * s, .2 * s]], { round: 14 })
    for (const q of [-1, 1]) f.plate(t.timber(.86), [0, .1 * s, (twin ? .33 : .19) * s * q], [[-.36 * s, 0], [.26 * s, 0], [.18 * s, .26 * s], [.02 * s, .34 * s], [-.18 * s, .2 * s], [-.36 * s, .1 * s]], .07 * s, { edge: .15 })
    f.middle(() => f.block(t.boards, [-.14 * s, .15 * s, 0], [.36 * s, .06 * s, (twin ? .6 : .32) * s], { edge: 0 }))
    if (shield) for (const q of [-1, 1]) f.plate(w.iron(0x6d675f), [.3 * s, .06 * s, (twin ? .47 : .33) * s * q], [[-.17 * s, 0], [.17 * s, 0], [.17 * s, .36 * s], [-q * .02 * s, .5 * s], [-.17 * s, .36 * s]], .045 * s, { turn: [PI / 2 - .24 * q, 0, 0], edge: .2 })
    t.part({ at: [0, .34 * s, 0], fire: u => ({ x: kick(u, .015, -.2) * s, pitch: kick(u, 0, .06) }) }, g => {
      for (const z of twin ? [-.15, .15] : [0]) {
        g.turned(bronze, [0, 0, z * s], [[0, -.4 * s], [.035 * s, -.4 * s], [.05 * s, -.36 * s], [.03 * s, -.32 * s], [.115 * s, -.28 * s], [.125 * s, -.2 * s], [.108 * s, .06 * s], [.088 * s, .5 * s], [.115 * s, .54 * s], [.115 * s, .6 * s], [.075 * s, .62 * s], [.07 * s, .5 * s]], { round: 14, turn: [0, -PI / 2, 0], crease: .7 })
        g.middle(() => { for (const v of [-.18, .08, .32]) g.hoop(dark, [v * s, 0, z * s], (v < 0 ? .127 : v < .2 ? .112 : .1) * s, .014 * s, { round: 12, turn: [0, PI / 2, 0] }) }); g.pipe(soot, [.56 * s, 0, z * s], .068 * s, .068 * s, .055 * s, 9)
      }
      g.rod(dark, [0, 0, (twin ? -.36 : -.23) * s], .035 * s, .035 * s, (twin ? .72 : .46) * s, { round: 7, turn: [0, 0, PI / 2] }); g.mark('muzzle', [.66 * s, 0, 0])
    })
  })
}
const archwall = built('archwall', STONE, t => {
  const { f } = t, wood = t.timber(.92); t.ashlars([0, 0, 0], 1.42, .2, .74, 1, 5, { look: shade(STONE.wall, .84), seed: 5 }); t.ashlars([0, .19, 0], 1.36, 1.04, .56, 4, 5, { rank: (row, u, k) => Math.abs(u) < .36 ? (row > 2 ? 2 : 0) : falling(4, u > 0 ? .8 : -.8, 1)(row, u, k), seed: 6, batter: .08 })
  for (const s of [-1, 1]) { f.rank(3, () => { f.block(t.ashlar, [0, 1.25, .98 * s], [.62, .06, .82], { edge: .2 }) }); f.rank(3, () => { for (const z of [.72, 1.2]) { f.block(w.rock(shade(STONE.wall, 1.05)), [.1, 1.4, z * s], [.36, .26, .3], { edge: .12 }); f.block(t.ashlar, [.1, 1.55, z * s], [.42, .05, .36], { edge: .25 }) } }) }
  // A tower of four posts through the wall, braced and planked, with a deck for the bow.
  for (const a of [-1, 1]) for (const b of [-1, 1]) { f.block(t.boards, [.42 * a, 1.2, .42 * b], [.12, 2.4, .12], { edge: .1, taper: [.92, .92] }); f.middle(() => t.beam(wood, [.42 * a, 1.72, .42 * b], [.42 * a, 2.26, .02 * b], .06, { edge: 0 })) }
  f.middle(() => { for (const a of [-1, 1]) { t.beam(wood, [-.42, 1.45, .43 * a], [.42, 2.24, .43 * a], .06, { edge: 0 }); t.beam(wood, [.42, 1.45, .43 * a], [-.42, 2.24, .43 * a], .055, { edge: 0 }) } })
  t.across(g => { for (let k = 0; k < 6; k++) { const x = (k - 2.5) * .185, one = () => g.block(w.pole(shade(STONE.wood, .92 + .1 * (k * 5 % 4))), [0, 2.37, x], [1.14, .06, .17], { edge: .12 }); if (k === 1) g.rank(2, one); else one() } for (const q of [-1, 1]) g.block(t.beamwood(.75), [0, 2.29, .42 * q], [1.12, .1, .11], { edge: 0 }) })
  f.rank(3, () => { for (const [k, z] of [-.36, 0, .36].entries()) f.at([.57, 2.5, z], [0, 0, 0], () => { f.plate(w.plain(k === 1 ? CLOTH_BLUE : 0x6e5a4c), [0, 0, 0], [[-.15, .2], [.15, .2], [.15, 0], [0, -.2], [-.15, 0]], .04, { turn: FACING, edge: .2 }); f.fine(() => f.ball(iron, [.03, .06, 0], [.025, .045, .045], { round: 8 })) }) })
  f.rank(1, () => { for (const s of [-1, 1]) f.plate(t.timber(1.02), [0, 2.4, .56 * s], [[-.54, 0], [.54, 0], [.54, .26], [-.54, .18]], .045, { edge: .15 }) }); t.ladder([-.86, 0, 0], [-.46, 2.4, 0], .32)
  // The bow itself: a stock on a swivel, arms of horn and steel, a string that runs forward with the bolt.
  t.part({ at: [0, 2.4, 0], head: true }, g => {
    g.turned(iron, [0, 0, 0], [[.15, 0], [.13, .06], [.06, .1], [.06, .24]], { round: 10 }); g.block(t.beamwood(.82), [.02, .3, 0], [.98, .1, .13], { edge: .16 }); g.block(iron, [.06, .36, 0], [.8, .03, .05], { edge: 0 }); g.block(iron, [.42, .3, 0], [.12, .16, .2], { edge: .2 })
    for (const q of [-1, 1]) { g.bent(w.bone(0x9d8d70), [[.45, .32, .06 * q], [.44, .33, .3 * q], [.31, .34, .56 * q], [.24, .34, .64 * q]], [.05, .044, .032, .02], { round: 7, flat: .7 }); g.fine(() => { g.block(steel, [.37, .335, .43 * q], [.06, .05, .05], { edge: .2, turn: [.5 * q, 0, 0] }); g.hoop(iron, [-.36, .3, .1 * q], .08, .014, { round: 9, turn: [0, 0, PI / 2] }) }) }
    t.part({ at: [0, .375, 0], fire: u => ({ x: u < .45 ? 0 : .34 * Math.exp(-(u - .45) * 5) * (1 - (u - .45) / .55) }) }, h => { h.middle(() => { for (const q of [-1, 1]) h.bent(cord, [[-.12, 0, 0], [.24, -.03, .63 * q]], .011, { round: 4 }) }); h.block(iron, [-.13, -.01, 0], [.07, .05, .09], { edge: .2 }) })
    t.part({ at: [-.1, .39, 0], fire: u => u < .45 ? {} : u < .72 ? { size: .002 } : { size: Math.min(1, (u - .72) / .16), y: .14 * (1 - Math.min(1, (u - .72) / .2)) } }, h => { h.pipe(w.pole(0xa98a5c), [0, 0, 0], .018, .018, .62, 6); h.gem(steel, [.62, 0, 0], .036, .15, { sides: 4, foot: .3, turn: [0, -PI / 2, 0] }); h.middle(() => { for (const v of [0, 1, 2]) h.at([.03, 0, 0], [0, 0, v * 2.09], () => h.plate(w.cloth(0xc9bfa6), [0, .035, 0], [[-.03, 0], [.13, 0], [.09, .04], [-.05, .04]], .008, { edge: 0 })) }) })
    g.mark('muzzle', [.72, .39, 0])
  })
  heap(t, [[.52, 1.1, .16], [.5, -1.16, .15], [.56, .66, .1], [-.46, 1, .13], [-.44, -.9, .12], [.02, 1.02, .2], [.02, -1.04, .2]], 21); f.middle(() => { t.barrel([-.56, .02, .74], .13, .3); t.sacks([-.5, 0, -.52], .8) })
})
const cannonwall = built('cannonwall', STONE, t => {
  const { f } = t; t.ashlars([0, 0, 0], 1.42, .2, .8, 1, 5, { look: shade(STONE.wall, .84), seed: 5 }); t.ashlars([0, .19, 0], 1.38, 1.1, .62, 4, 5, { rank: (row, u, k) => Math.abs(u) < .5 ? 0 : falling(4, u > 0 ? .95 : -.95, 2)(row, u, k), seed: 9, batter: .06 })
  for (const s of [-1, 1]) f.rank(3, () => { f.block(t.ashlar, [0, 1.31, 1.12 * s], [.68, .06, .56], { edge: .2 }); f.block(w.rock(shade(STONE.wall, 1.05)), [.16, 1.46, 1.18 * s], [.34, .26, .36], { edge: .12 }); f.block(t.ashlar, [.16, 1.61, 1.18 * s], [.4, .05, .42], { edge: .25 }) })
  // The bastion in its middle, bound with iron, and the breastwork around the gun deck.
  f.turned(t.drum(.32, .86), [0, 0, 0], [[.9, 0], [.86, .3], [.78, .62]], { round: 22, crease: 2 }); f.turned(t.drum(.28), [0, 0, 0], [[.78, .6], [.74, 1.6]], { round: 22, crease: 2 }); f.turned(t.ashlar, [0, 0, 0], [[.74, 1.54], [.82, 1.62], [.82, 1.68], [.64, 1.68]], { round: 22 }); f.turned(t.coarse, [0, 0, 0], [[.66, 1.67], [0, 1.69]], { round: 16 }); f.rank(1, () => f.hoop(iron, [0, 1.2, 0], .768, .022, { round: 22, tall: 1.7 }))
  f.at([0, 0, 0], [.5, 0, 0], () => t.wound([.785, .86, 0], 0, .8, .62, { seed: 4, bend: .785 })); f.at([0, 0, 0], [-1.0, 0, 0], () => t.slit([.77, 1.0, 0], 0, .34)); t.wound([-.76, 1.1, 0], PI, .6, .5, { seed: 8, bend: .76, ranks: [2, 1, 2, 1, 3, 1, 3, 2, 2] })
  f.around(9, .73, ([x, , z], a, k) => { const one = () => f.block(w.rock(shade(STONE.wall, .94 + .05 * (k % 3))), [x, 1.77, z], [.18, .2, .34], { edge: .13, turn: [a, 0, 0] }); if (k % 9) f.rank([0, 3, 1, 2, 3, 2, 3, 1, 3][k], one) })
  swivel(t, 1.69, 1.08, {}); f.middle(() => { t.balls([-.62, 0, 1.0], .085); t.barrel([-.66, 0, -.96], .13, .3); f.rank(3, () => t.barrel([-.16, 1.34, -.98], .1, .24)) }); f.rank(1, () => t.ladder([-1.2, 0, 0], [-.74, 1.74, 0], .3))
  heap(t, [[.56, 1.16, .16], [.62, -1.1, .15], [.9, .5, .13], [1.0, .28, .09], [-.5, 1.1, .14], [.04, 1.1, .2], [0, -1.12, .2]], 31); for (const [k, [x, z]] of [[.9, -.3], [.5, 1.36], [-.8, .4]].entries()) t.weeds([x, 0, z], 6, .22, k + 19)
})
const fortress = built('fortress', STONE, t => {
  const { f } = t, R = 1.28, H = 1.62, low = [1.86, 1.2, 1.55, .92]
  const gate = (yaw: number) => { const c = Math.cos(yaw), s = Math.sin(yaw); t.gateway([c * R, 0, s * R], .92, H, .72, 1.12, .4, { yaw, look: t.wall(.3) }); t.voussoirs([c * (R + .2), 0, s * (R + .2)], .72, 1.12, { yaw, size: .14, deep: .1, edge: 0 }); t.portcullis([c * (R + .06), 0, s * (R + .06)], .72, 1.12, .06, { yaw }) }
  gate(0); gate(PI); f.block(soot, [0, .6, 0], [2.2, 1.1, .7], { edge: 0 }); f.block(t.coarse, [0, H - .1, 0], [2.3, .06, 2.3], { edge: 0 })
  for (const s of [-1, 1]) { f.block(t.wall(.3), [0, H / 2, R * s], [1.9, H, .4], { edge: 0 }); t.slit([-.5, .85, (R + .2) * s], PI / 2 * s, .36); t.wound([.32, .86, (R + .2) * s], PI / 2 * s, .74, .6, { seed: 5 + s }) }
  for (const yaw of [0, PI / 2, PI, -PI / 2]) f.at([0, 0, 0], [yaw, 0, 0], () => { f.rank(1, () => f.block(t.ashlar, [R + .06, H - .02, 0], [.38, .07, 1.9], { edge: 0 })); f.rank(3, () => { for (const z of [-.52, 0, .52]) f.block(w.rock(shade(STONE.wall, 1.04)), [R + .13, H + .13, z], [.15, .26, .28], { edge: 0 }) }) })
  // Four round turrets. Their hats go first, then their crowns, and at the end one of them is hardly more than a stump.
  for (const [k, [a, b]] of ([[1, 1], [1, -1], [-1, 1], [-1, -1]] as const).entries()) {
    t.part({ at: [R * a, 0, R * b] }, g => {
      const h = low[k], whole = 1.86, out = (y: number) => .41 - .025 * (y - .48) / 1.38
      g.turned(t.drum(.28, .84), [0, 0, 0], [[.5, 0], [.46, .26], [.41, .5]], { round: 15, crease: 2 }); g.turned(t.drum(.26), [0, 0, 0], [[.41, .48], [out(h), h]], { round: 15, crease: 2 }); g.turned(w.rock(0x4a433c), [0, 0, 0], [[out(h), h - .02], [.24, h - .1], [0, h - .14]], { round: 9 })
      g.around(f.far ? 3 : 5, .33, ([x, , z], q, i) => g.block(w.rock(shade(STONE.wall, .82 + .07 * (i % 3))), [x, h + .02 + .05 * (i % 2), z], [.17, .13 + .07 * (i % 3), .3], { edge: 0, turn: [q, 0, .12 * (i % 3 - 1)] }))
      if (h < whole) g.rank(k === 3 ? 1 : 2, () => g.turned(t.drum(.26), [0, 0, 0], [[out(h) + .004, h - .02], [.385, whole]], { round: 15, crease: 2 }))
      g.rank(2, () => { g.turned(t.drum(.26), [0, 0, 0], [[.385, whole], [.46, 1.98], [.46, 2.06], [.36, 2.06], [.36, 1.98], [0, 1.98]], { round: 15, crease: .7 }); g.at([0, 1.66, 0], [Math.atan2(b, a), 0, 0], () => t.slit([.39, 0, 0], 0, .26)) })
      g.rank(3, () => g.around(f.far > 1 ? 4 : 6, .41, ([x, , z], q) => g.block(w.rock(shade(STONE.wall, 1.04)), [x, 2.15, z], [.12, .2, f.far > 1 ? .3 : .22], { edge: 0, turn: [q, 0, 0] })))
    })
    f.rank(3, () => { t.part({ at: [R * a, 2.28, R * b] }, g => { g.middle(() => g.around(4, .33, ([x, , z]) => g.block(t.boards, [x, -.03, z], [.05, .34, .05], { edge: 0 }), .5)); t.cone([0, .13, 0], .46, .62, { round: 14, look: w.shingles(SLATE_BLUE, .12) }) }) })
  }
  // The keep that carries the guns.
  stack(f, t.wall(.3), [0, 0, 0], [[.72, .72, H - .12], [.62, .62, H + .22], [.6, .6, 2.9]], { cap: false }); t.wound([.61, 2.32, .24], 0, .62, .56, { seed: 12 }); t.wound([-.2, 2.42, -.61], -PI / 2, .56, .5, { seed: 14, ranks: [2, 1, 3, 2, 1, 2, 3, 2, 1] }); t.light_([-.61, 2.1, 0], PI, .15, .32); t.light_([.1, 2.1, .61], PI / 2, .15, .32); t.light_([.61, 2.1, -.32], 0, .13, .28)
  const top = 2.98; stack(f, t.wall(.28, 1.03), [0, top, 0], [[.62, .62, -.2], [.72, .72, -.08], [.72, .72, 0]]); f.rank(1, () => { for (const y of [2.76]) stack(f, iron, [0, y, 0], [[.63, .63, 0], [.63, .63, .05]], { cap: false }) })
  for (const s of [-1, 1]) { f.rank(1, () => { f.block(t.wall(.28, 1.03), [.66 * s, top + .06, 0], [.12, .12, 1.44], { edge: 0 }) }); f.rank(2, () => f.block(t.wall(.28, 1.03), [0, top + .06, .66 * s], [1.2, .12, .12], { edge: 0 })); for (const z of [-.6, 0, .6]) f.rank(z ? 2 : 3, () => { f.block(w.rock(shade(STONE.wall, 1.04)), [.66 * s, top + .19, z], [.13, .17, .24], { edge: 0 }); if (!z) f.block(w.rock(shade(STONE.wall, 1.04)), [0, top + .19, .66 * s], [.24, .17, .13], { edge: 0 }) }) }
  swivel(t, 3.0, .92, { twin: true }); f.rank(3, () => t.hanging([1.5, 1.52, 0], 0, .3, .38)); heap(t, [[1.7, .72, .14], [1.66, -.6, .13], [-1.62, .74, .14], [.4, 1.74, .15], [.7, 1.66, .1], [.24, -1.72, .15], [1.5, 1.78, .16], [-1.72, -1.4, .17], [-1.4, -1.7, .13]], 41)
})

export const RAMPARTS: Kin = { greatwall, walltower, pad, ruinpad, barricade, spikes, stonewall, archwall, cannonwall, fortress }
