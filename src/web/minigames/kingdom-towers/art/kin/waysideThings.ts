// What stands about the small scenes by the wayside: a crag with ledges for goats, a tree with a branch to swing from, a block of ice to
// dive from, the cart on its rails, the hole in the ground and what is in it.
import { type Model, thing } from '../../scene/cast'
import { wagon } from '../creatures'
import { Body, clamp, ease, loop, once, type Rig, turn } from '../moves'
import { gem, glass, iron, lamp, LEAF, leaf, matt, metal, type Paint, plain, rock, shade, type Smith, type Vec, wood } from '../smith'
import { bumps, puff } from '../wild'

const { PI, sin, cos, hypot } = Math
const hashed = (i: number, j: number, seed: number) => (bumps(i * 7.31 + seed * 3.7, j * 5.17 + seed, seed * 1.9) + 1) / 2
const flat = (f: Smith, look: Paint, faces: readonly (readonly Vec[])[]) => {
  const p: Vec[] = [], n: Vec[] = [], t: number[] = []
  for (const [a, b, c, d] of faces) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(m[0], m[1], m[2]) || 1, q: Vec = [m[0] / l, m[1] / l, m[2] / l], k = p.length; p.push(a, b, c); n.push(q, q, q); t.push(k, k + 1, k + 2); if (d) { p.push(d); n.push(q); t.push(k, k + 2, k + 3) } }
  f.mesh(look, p, n, t)
}
/** A step of rock whose top lies exactly at `y1`, with something growing on it. */
function ledge(f: Smith, look: Paint, cap: Paint, [x, z]: readonly [number, number], [rx, rz]: readonly [number, number], y0: number, y1: number, seed: number) {
  const n = f.far === 0 ? 10 : f.far === 1 ? 8 : 6, h = y1 - y0, ring = (y: number, k: number, q: number): Vec[] => Array.from({ length: n }, (_, i) => { const a = (i + (hashed(i, 1, seed) - .5) * .5) / n * PI * 2, r = (.86 + hashed(i, 2, seed) * .28) * k * (1 + (hashed(i, q, seed + 5) - .5) * .16); return [x + cos(a) * rx * r, y, z + sin(a) * rz * r] })
  const rows = f.far > 1 ? [ring(y0, 1.2, 1), ring(y1 - .04, .98, 3)] : [ring(y0, 1.24, 1), ring(y0 + h * .4, 1.12, 2), ring(y0 + h * .46, 1.02, 2), ring(y1 - .05, .99, 3)], faces: Vec[][] = []
  for (let r = 1; r < rows.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([rows[r - 1][i], rows[r][i], rows[r][j], rows[r - 1][j]]) } flat(f, look, faces)
  const rim = rows[rows.length - 1], lip = rim.map(([px, , pz]): Vec => [x + (px - x) * .9, y1, z + (pz - z) * .9]), top: Vec[][] = rim.map((p, i) => [p, lip[i], lip[(i + 1) % n], rim[(i + 1) % n]]); for (let i = 1; i < n - 1; i++) top.push([lip[0], lip[i + 1], lip[i]]); flat(f, cap, top)
  f.fine(() => { for (let k = 0; k < 5; k++) { const a = k * 2.4 + seed, r = .5 + hashed(k, 4, seed) * .36; f.tufts(cap, [x + cos(a) * rx * r, y1 - .02, z + sin(a) * rz * r], .03, 5, .09, { droop: .2, wide: .5 }) } })
}
const STONE_ = rock(0x787468, 0x9d9888), DARKER = rock(0x68655c, 0x8b8778)
/** What grows on top, by the region: moss, snow, dry lichen, or only ash. */
const caps: readonly (readonly [readonly number[], Paint])[] = [[[0], leaf(0x63744a, 0x86955c)], [[1], matt(0xbccad8, 0xd3dee8)], [[2], matt(0x9c8a62, 0xb7a57a)], [[3], matt(0x4a4441, 0x605853)]]
/** Ledges for the goat that climbs: the low one, the middle one and the summit. */
export const LEDGES: readonly Vec[] = [[0, .55, .05], [.88, 1.05, -.69], [-.68, 1.6, -.93]]
const goatcrag = thing('goatcrag', f => {
  for (const [which, cap] of caps) f.sorts(which, () => { ledge(f, DARKER, cap, [LEDGES[0][0], LEDGES[0][2]], [.56, .42], -.08, LEDGES[0][1], 3); ledge(f, STONE_, cap, [LEDGES[1][0], LEDGES[1][2]], [.52, .46], -.08, LEDGES[1][1], 7); ledge(f, STONE_, cap, [LEDGES[2][0], LEDGES[2][2]], [.6, .5], -.08, LEDGES[2][1], 11); ledge(f, DARKER, cap, [.08, -1.0], [.55, .42], -.08, .92, 15) })
  f.middle(() => { for (const [x, z, r, k] of [[-1.25, -.35, .24, 1], [.62, .3, .2, 2], [1.5, -.45, .22, 3], [-.6, .38, .15, 4]]) f.rock(DARKER, [x, r * .3, z], [r, r * .72, r * .85], k * 7, { rough: .24 }) })
}, { fine: 1.4 })
/** The stone the chief of the spirits sits on; its top is a table. */
export const SEAT_OF_CHIEF = .52
const chiefstone = thing('chiefstone', f => { for (const [which, cap] of caps) f.sorts(which, () => { ledge(f, STONE_, cap, [0, 0], [.6, .52], -.08, SEAT_OF_CHIEF, 21); ledge(f, DARKER, cap, [.55, .28], [.3, .26], -.06, .24, 25) }); f.middle(() => { f.rock(DARKER, [-.62, .08, .2], [.22, .18, .2], 31, { rough: .24 }); f.fine(() => { for (let k = 0; k < 5; k++) f.bent(lamp(0xb98a48), [[.1 + k * .09, .16 + (k % 2) * .07, .535 - k * .035], [.14 + k * .09, .24 + (k % 2) * .05, .52 - k * .04]], .009, { round: 4 }) }) }) }, { fine: 1.2 })
const pebble = thing('pebble', f => { f.sorts([0, 2, 4], () => f.rock(STONE_, [0, 0, 0], [.1, .08, .09], 5, { rough: .24, fine: 0 })); f.sorts([1, 3], () => { f.rock(DARKER, [0, 0, 0], [.13, .1, .11], 9, { rough: .24, fine: 0 }); f.ball(leaf(0x63744a, 0x86955c), [0, .03, 0], [.1, .08, .09], { round: 7, from: .5 }) }) }, { coarse: 1 })

// ---- the tree the monkeys live in ------------------------------------------------------------------------------------------------------
/** The low branch runs along x at this height, a little in front of the trunk. */
export const BRANCH = { y: 1.75, z: .2 } as const
const banyan = thing('banyan', f => {
  const bark = wood(0x6e5a48, 0x8a7560), crown: Paint = { c: 0x476236, kind: LEAF, gloss: .45, to: 0x7a9250 }
  // Several trunks that have grown together, and a hall of roots hanging down.
  f.bent(bark, [[-.02, -.06, 0], [.04, .7, .02], [-.06, 1.5, .02], [-.3, 2.3, -.12]], [.3, .19, .17, .11], { round: 9 }); f.bent(bark, [[-.26, -.06, .1], [-.2, .6, .05], [-.08, 1.35, .02]], [.17, .1, .08], { round: 7 }); f.bent(bark, [[.24, -.06, -.12], [.16, .55, -.08], [.02, 1.3, 0]], [.16, .1, .07], { round: 7 })
  f.middle(() => { for (let k = 0; k < 6; k++) { const a = k * 1.05 + .4; f.bent(bark, [[cos(a) * .2, .26, sin(a) * .2], [cos(a) * .42, .08, sin(a) * .42], [cos(a) * .72, -.05, sin(a) * .72]], [.1, .075, .02], { round: 6 }) } })
  f.bent(bark, [[-.04, 1.42, .04], [.3, BRANCH.y - .1, BRANCH.z * .8], [.8, BRANCH.y - .02, BRANCH.z], [1.35, BRANCH.y - .01, BRANCH.z], [1.72, BRANCH.y + .1, BRANCH.z + .02]], [.13, .1, .075, .055, .02], { round: 7 })
  f.middle(() => { f.bent(bark, [[-.1, 1.6, 0], [-.6, 2.05, .1], [-1.05, 2.3, .05]], [.1, .07, .03], { round: 6 }); f.bent(bark, [[-.2, 2.0, -.08], [.1, 2.5, -.4], [.25, 2.75, -.6]], [.09, .06, .03], { round: 6 }); for (const [x, z, y, l] of [[-.9, .12, 2.2, 1.5], [-.66, .16, 2.05, 1.1], [-1.05, -.06, 2.28, 2.2], [.42, .22, 1.66, .5], [1.5, .22, 1.76, .42], [-.45, -.34, 2.2, 1.7]]) f.bent(wood(0x8a7560), [[x, y, z], [x + .03, y - l * .5, z + .02], [x - .01, y - l, z]], [.018, .013, .007], { round: 4 }) })
  for (const [x, y, z, r, k] of [[-.62, 2.72, -.3, .62, 1], [.0, 2.98, -.62, .6, 2], [-1.12, 2.42, .02, .46, 3], [.5, 2.62, -.72, .44, 4], [-.7, 2.45, -.82, .5, 5]]) { const tone = .86 + (k % 3) * .1; puff(f, { ...crown, c: shade(crown.c, tone * .82), to: shade(crown.to!, tone) }, [x, y, z], [r, r * .74, r], k * 1.7, { ragged: 14, long: .2 }) }
  puff(f, crown, [1.74, BRANCH.y + .2, BRANCH.z], [.2, .15, .2], 9, { ragged: 8, long: .16, fine: 7 }); f.fine(() => { for (let k = 0; k < 9; k++) f.ball(plain(0xb8893c), [-.6 + cos(k * 2.4) * .5, 2.42 - (k % 3) * .04, -.3 + sin(k * 2.4) * .45], [.04, .045, .04], { round: 6 }) })
}, { fine: 1.6 })
const bunch = (f: Smith, many: number) => { const peel = plain(0xcfa840, 0xe0c062); for (let k = 0; k < many; k++) f.at([0, 0, (k - (many - 1) / 2) * .045], [(k - (many - 1) / 2) * .35, 0, 0], () => { f.bent(peel, [[-.1, .035, 0], [-.05, -.005, 0], [.03, -.012, 0], [.1, .03, 0]], [.013, .027, .027, .009], { round: 6 }); f.ball(plain(0x5a4426), [.106, .035, 0], [.011, .011, .011], { round: 4 }) }) }
const bananas = thing('bananas', f => f.keep(() => bunch(f, 3)), { coarse: 1 })
const peel = thing('peel', f => f.keep(() => { for (let k = 0; k < 4; k++) { const a = k * 1.57; f.blade(plain(0xcfa840, 0xe6d08a), [0, .05, 0], [cos(a) * .12, .01, sin(a) * .12], .045, .4) } }), { coarse: 1 })

// ---- ice -----------------------------------------------------------------------------------------------------------------------------------
const ICE = plain(0x8fb3c8, 0xb4cfde), RIME = matt(0xbccad8, 0xd3dee8)
/** Up from behind, a step to stand on, and a drop. Ahead is the water. */
const iceblock = thing('iceblock', f => {
  const w = .36, a: Vec[] = [[-.66, -.02, w], [-.04, .5, w * .95], [.42, .5, w * .86], [.5, -.02, w * .96]], b = a.map(([x, y, z]): Vec => [x, y, -z])
  flat(f, ICE, [[a[0], a[3], a[2], a[1]], [b[0], b[1], b[2], b[3]], [a[3], b[3], b[2], a[2]]]); flat(f, RIME, [[a[0], a[1], b[1], b[0]], [a[1], a[2], b[2], b[1]]])
  f.middle(() => { for (let k = 0; k < 4; k++) { const x = -.54 + k * .14, y = .08 + k * .118; f.block(RIME, [x, y, 0], [.09, .03, w * 1.7], { edge: .3 }) } f.both(() => { f.ball(RIME, [.2, .5, w * .74], [.26, .05, .1], { round: 8 }); for (let k = 0; k < 4; k++) f.horn(glass(0xc4dcea), [[.46 - k * .11, .5 - k * .002, w * .88], [.47 - k * .11, .5 - .12 - (k % 2) * .08, w * .9]], .02, { round: 5 }) }) })
}, { coarse: 1, fine: 1.4 })
const floe = thing('floe', f => { f.turned(ICE, [0, 0, 0], [[.82, -.07], [1, 0], [.97, .05]], { round: 7, crease: 3 }); f.turned(RIME, [0, 0, 0], [[.97, .05], [.86, .075], [0, .08]], { round: 7, crease: 3 }) }, { coarse: 1 })
const icelump = thing('icelump', f => { for (let k = 0; k < 3; k++) f.sorts(k ? [k, k + 2] : [0], () => { f.rock(ICE, [0, .1, 0], [.22, .3 + k * .06, .19], 40 + k, { rough: .26, fine: 0 }); f.rock(RIME, [.12, .0, .1], [.2, .13, .17], 50 + k, { rough: .2, fine: 0 }) }) }, { coarse: 1 })

// ---- on the frogs' pond ------------------------------------------------------------------------------------------------------------------------
const pad = leaf(0x5c7440, 0x829452)
const lilypad = thing('lilypad', f => {
  const n = f.far ? 12 : 20, rim: Vec[] = [], inner: Vec[] = []; for (let k = 0; k <= n; k++) { const a = .16 + k / n * (PI * 2 - .32); rim.push([cos(a), .035, sin(a)]); inner.push([cos(a) * .88, .0, sin(a) * .88]) }
  const faces: Vec[][] = []; for (let k = 0; k < n; k++) { faces.push([inner[k], rim[k], rim[k + 1], inner[k + 1]].reverse()); faces.push([[0, .012, 0], inner[k + 1], inner[k]]) } flat(f, pad, faces); f.fine(() => { for (let k = 0; k < 9; k++) { const a = .3 + k / 8 * (PI * 2 - .6); f.bent(leaf(0x93a368), [[cos(a) * .08, .016, sin(a) * .08], [cos(a) * .86, .008, sin(a) * .86]], .008, { round: 3, flat: .5 }) } })
}, { coarse: 1 })
const waterlily = thing('waterlily', f => { const rose = plain(0xd3aeb6, 0xeadfe0); f.keep(() => { for (let k = 0; k < 8; k++) { const a = k * PI / 4; f.blade(rose, [0, .02, 0], [cos(a) * .17, .09, sin(a) * .17], .06, .45) } for (let k = 0; k < 6; k++) { const a = k * PI / 3 + .3; f.blade(rose, [0, .03, 0], [cos(a) * .1, .16, sin(a) * .1], .05, .45) } f.ball(lamp(0xd9a848), [0, .07, 0], [.032, .04, .032], { round: 7 }) }) }, { coarse: 1 })
const tongue = thing('tongue', f => f.keep(() => { f.pipe(plain(0xb86a66), [0, 0, 0], .026, .018, 1, 6); f.ball(plain(0xb86a66), [1, 0, 0], [.045, .035, .035], { round: 6 }) }), { coarse: 1 })

// ---- the goblins' pit ---------------------------------------------------------------------------------------------------------------------------
const plank = wood(0x7a5c3e, 0x957450), band = iron(0x5b5f64), ore = rock(0x6a6474, 0x8a8494), shard = gem(0x7a6aa8, 0xa99ad0)
const heap = (f: Smith, at: Vec, r: number, tall: number, many: number, seed: number) => { f.rock(ore, at, [r, tall, r * .82], seed, { rough: .2, fine: 0 }); for (let k = 0; k < many; k++) { const a = k * 2.4 + seed, d = r * (.25 + (k % 3) * .24); f.gem(shard, [at[0] + cos(a) * d, at[1] + tall * (.55 - d * .5), at[2] + sin(a) * d * .8], .045 + (k % 2) * .02, .17 + (k % 3) * .05, { sides: 5, turn: [a, -.35 - (k % 2) * .3, 0] }) } }
const minecart: Model = { name: 'orecart', rig: wagon({ wheels: [{ at: [.24, .12, .2], r: .12 }, { at: [-.24, .12, .2], r: .12 }], arm: [0, .3, 0], mast: [0, .5, 0], blow: 'none' }), fine: 1.3, build: f => {
  f.on(0); f.block(plank, [0, .19, 0], [.72, .06, .3], { edge: .1 }); const side = (z: number) => f.block(plank, [0, .4, z], [.84, .36, .045], { edge: .1, lean: [0, z > 0 ? .06 : -.06] }); side(.235); side(-.235); for (const x of [-1, 1]) f.block(plank, [x * .4, .4, 0], [.045, .36, .5], { edge: .1, lean: [x * .06, 0] })
  f.middle(() => { for (const x of [-.26, .26]) { f.block(band, [x, .41, .262], [.05, .4, .02], { edge: .1, lean: [0, .06] }); f.block(band, [x, .41, -.262], [.05, .4, .02], { edge: .1, lean: [0, -.06] }) } f.both(() => f.pipe(band, [-.47, .575, .296], .018, .018, .94, 5)); f.hoop(band, [-.5, .36, 0], .055, .013, { round: 9 }) })
  f.rank(1, () => heap(f, [0, .44, 0], .3, .13, 4, 2)); f.rank(2, () => heap(f, [.02, .58, .0], .3, .18, 7, 5))
  for (const [k, z] of [[4, 1], [5, -1], [6, 1], [7, -1]]) { f.on(k); f.rod(band, [0, 0, -.025 * z], .12, .12, .04, { round: 11, turn: [0, 0, PI / 2 * z] }); f.fine(() => f.rod(iron(0x8a8f94), [0, 0, .0], .04, .04, .035, { round: 8, turn: [0, 0, PI / 2 * z] })) }
} }
const rails = thing('rails', f => { const rail = metal(0x7d8288), tie = wood(0x5e4a38, 0x75604a); f.keep(() => f.both(() => f.block(rail, [0, .05, .2], [3.5, .035, .035], { edge: .1 }))); for (let k = -3; k <= 3; k++) f.block(tie, [k * .52, .015, 0], [.14, .045, .62], { edge: .12, turn: [(k % 2) * .05, 0, 0] }); for (const x of [-1, 1]) { f.block(tie, [x * 1.78, .14, 0], [.1, .26, .1], { edge: .12 }); f.block(tie, [x * 1.72, .24, 0], [.08, .1, .56], { edge: .12 }) } }, { coarse: 1, fine: 1.6 })
const oreheap = thing('oreheap', f => { heap(f, [0, .06, 0], .42, .26, 9, 8); f.middle(() => { for (let k = 0; k < 6; k++) f.rock(ore, [cos(k * 1.1) * .5, .02, sin(k * 1.1) * .42], [.09, .07, .08], 60 + k, { fine: 0 }) }) }, { coarse: 1 })
const lode = thing('lode', f => {
  f.rock(ore, [0, .12, -.05], [.62, .42, .46], 3, { rough: .22 }); f.rock(ore, [-.46, .02, .1], [.34, .26, .3], 6, { rough: .24, fine: 0 }); f.rock(ore, [.5, .0, .06], [.32, .24, .3], 8, { rough: .24, fine: 0 })
  const roll = (k: number) => hashed(k, 3, 12); for (let k = 0; k < 9; k++) { const a = k * .72 - 2.6, out = k ? .24 + roll(k) * .2 : 0, tall = k ? .42 + roll(k + 9) * .4 : 1.05; f.gem(shard, [cos(a) * out, .24, sin(a) * out * .7 - .06], k ? .08 + roll(k + 4) * .035 : .15, tall, { sides: 6, tip: .3, turn: [a, k ? -.3 - roll(k + 2) * .42 : -.06, 0] }) }
  f.middle(() => f.both(() => { f.gem(shard, [.36, .16, .22], .05, .26, { sides: 5, turn: [.6, -.7, 0] }); f.gem(shard, [.5, .12, .14], .06, .3, { sides: 5, turn: [.2, -.9, 0] }) }))
}, { fine: 1.3 })

// ---- buried treasure ------------------------------------------------------------------------------------------------------------------------------
const EARTH = matt(0x64523e, 0x7f6b52)
const pit = thing('pit', f => {
  f.turned(plain(0x35281d), [0, .012, 0], [[.4, 0], [.36, .004], [0, .004]], { round: 13, wide: .82 }); const n = f.far ? 8 : 13; for (let k = 0; k < n; k++) { const a = k / n * PI * 2, r = .46 + hashed(k, 1, 4) * .1; f.rock(EARTH, [cos(a) * r, .02, sin(a) * r * .82], [.17, .1 + hashed(k, 2, 4) * .06, .14], 70 + k, { rough: .2, fine: 0, turn: [a, 0, 0] }) }
  f.rock(EARTH, [.62, .06, -.42], [.44, .26, .36], 90, { rough: .1, fine: 1 }); f.rock(EARTH, [.3, .03, -.6], [.32, .18, .27], 93, { rough: .1, fine: 1 }); f.middle(() => { for (let k = 0; k < 9; k++) { const a = k * 2.4, r = .14 + (k % 3) * .12; f.rock(EARTH, [.6 + cos(a) * r, .27 - r * .42, -.44 + sin(a) * r * .8], [.07, .05, .06], 110 + k, { fine: 0 }) } }); f.middle(() => { for (let k = 0; k < 7; k++) f.rock(rock(0x8a857a), [cos(k * 2.1) * .72, .02, sin(k * 2.1) * .56], [.05, .04, .05], 100 + k, { fine: 0 }) })
}, { fine: 1.2 })
/** The lid goes up as the clip runs. */
const lidded: Rig = { bones: 2, upper: new Set(), waist: 0, stride: 1, runs: 1, middle: .2, clips: { idle: loop(1, () => box(0)), hit: once(16, t => box(ease(clamp(t)))) } }
function box(open: number) { const p = new Body(2); p.put(0, [0, 0, 0], turn(0)); p.hang(1, 0, [-.15, .25, 0], turn(0, open * 1.85)); return p }
const strongbox: Model = { name: 'strongbox', rig: lidded, fine: 1.2, build: f => {
  const lid = [.0, .4, .8, 1.2, 1.57, 1.94, 2.34, 2.74, PI]; f.on(0); f.block(plank, [0, .125, 0], [.3, .25, .46], { edge: .08 }); f.keep(() => { for (const z of [-.17, .17]) f.block(band, [0, .125, z], [.32, .26, .045], { edge: .1 }); f.block(metal(0xa9813c), [.155, .2, 0], [.03, .1, .09], { edge: .2 }) })
  const gold = metal(0xc79a40), hoard = lamp(0xb8872e); f.keep(() => { f.ball(hoard, [0, .235, 0], [.13, .07, .2], { round: 9 }); f.middle(() => { for (let k = 0; k < 14; k++) { const a = k * 2.4, r = .025 + (k % 4) * .038; f.rod(gold, [cos(a) * r, .275 - r * .3, sin(a) * r * 1.4], .03, .03, .012, { round: 8, turn: [a, .4 + (k % 3) * .2, 0] }) } f.gem(gem(0x8a3c44, 0xb86a6a), [.03, .3, .08], .026, .05, { sides: 6, tip: .5, foot: .5 }); f.gem(gem(0x4a6a92, 0x7a9ac0), [-.02, .3, -.09], .024, .046, { sides: 6, tip: .5, foot: .5 }) }) })
  f.on(1); const row = (z: number): Vec[] => lid.map((a): Vec => [.15 + cos(a) * .155, sin(a) * .1, z]); f.sheet(plank, [row(-.23), row(0), row(.23)], .02); f.keep(() => { for (const z of [-.17, .17]) f.bent(band, lid.filter((_, k) => k % 2 === 0).map((a): Vec => [.15 + cos(a) * .165, sin(a) * .112, z]), .022, { round: 4 }) })
} }

// ---- what the herbalist looks for --------------------------------------------------------------------------------------------------------------------
const HERB: readonly number[] = [0x96707a, 0xbf9a5a, 0x8691a8, 0xb07a64, 0x8a7c9a]
const herbs = thing('herbs', f => { HERB.forEach((c, sort) => f.sorts([sort], () => { const bloom = plain(shade(c, .85), shade(c, 1.2)); for (let k = 0; k < 6; k++) { const a = k * 1.26 + sort, r = k ? .15 + (k % 2) * .05 : 0, h = .3 + (k % 3) * .07, x = cos(a) * r, z = sin(a) * r, lean = r * .5; f.bent(leaf(0x5d7440), [[x, -.02, z], [x + cos(a) * lean * .5, h * .6, z + sin(a) * lean * .5], [x + cos(a) * lean, h, z + sin(a) * lean]], .011, { round: 4 }); f.keep(() => { if (sort % 2 || f.far) f.ball(bloom, [x + cos(a) * lean, h + .02, z + sin(a) * lean], [.055, .045, .055], { round: f.far ? 4 : 7 }); else for (let p = 0; p < 5; p++) { const b = p * 1.257; f.blade(bloom, [x + cos(a) * lean, h, z + sin(a) * lean], [x + cos(a) * lean + cos(b) * .085, h + .035, z + sin(a) * lean + sin(b) * .085], .05, .55) } }); f.middle(() => f.blade(leaf(0x5d7440, 0x86955a), [x, .0, z], [x + cos(a + 1) * .15, .13, z + sin(a + 1) * .15], .055, .5)) } })) }, { coarse: 1, fine: .8 })

// ---- wood, and a few arrows that missed ------------------------------------------------------------------------------------------------------------------
/** The pale wound the axe has made so far. */
const notch = thing('notch', f => f.keep(() => { f.ball(wood(0xcfae7c, 0xdcc294), [0, 0, 0], [.055, .085, .1], { round: 8 }); f.ball(wood(0x9c7850), [.03, 0, 0], [.03, .035, .085], { round: 7 }) }), { coarse: 1 })
const billet = thing('billet', f => { f.rod(wood(0x7a5a3c, 0x8c6c4a), [0, 0, 0], .1, .095, .32, { round: 9 }); f.rod(wood(0xcaa674), [0, .32, 0], .088, .088, .006, { round: 9 }) }, { coarse: 1 })
const split = thing('split', f => { f.turned(wood(0x7a5a3c, 0x8c6c4a), [0, 0, 0], [[.1, 0], [.095, .32], [0, .325]], { round: 9 }); f.block(wood(0xd6b684, 0xe2c89a), [.05, .16, 0], [.1, .326, .2], { edge: 0 }) }, { coarse: 1 })
const block_ = thing('choppingblock', f => { f.turned(wood(0x6a5038), [0, -.04, 0], [[.27, 0], [.21, .1], [.2, .3], [.19, .31]], { round: 11 }); f.turned(wood(0xc09a68), [0, .27, 0], [[.185, 0], [.1, .008], [0, .008]], { round: 11 }); f.fine(() => { for (let k = 0; k < 3; k++) f.block(wood(0x7a5a3a), [-.06 + k * .06, .28, .03 * (k - 1)], [.012, .006, .12], { edge: 0, turn: [.4 * k, 0, 0] }) }) }, { coarse: 1 })
const chips = thing('chips', f => { for (let k = 0; k < 12; k++) { const a = k * 2.4, r = .12 + (k % 5) * .09; f.block(wood(0xc9a672, 0xdcc294), [cos(a) * r, .012, sin(a) * r], [.07, .018, .04], { edge: 0, turn: [a * 3, .2, 0] }) } }, { coarse: 1 })

export const WAYSIDE_THINGS = { goatcrag, chiefstone, pebble, banyan, bananas, peel, iceblock, floe, icelump, lilypad, waterlily, tongue, minecart, rails, oreheap, lode, pit, strongbox, herbs, notch, billet, split, choppingblock: block_, chips } satisfies Record<string, Model>
