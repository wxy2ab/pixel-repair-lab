// Mountains at the edge of the map, each a landscape of its own.
import { bumps, fir, relief, ridges, rough, type Spine, stack, strewn, terraced } from './countryRock'
import { bay, chance, clamp, ease, faces, hull, lerp, matt, type Model, type Paint, panes, PI, rock, roof, several, shaft, shingles, type Smith, stones, TAU, type Vec, wood } from './countryKit'
import { ember, leaf } from '../smith'

const snow = matt(0xd3dce4, 0xe9eef2), turf = leaf(0x59643a, 0x788050), needles = leaf(0x3c4a34, 0x57664a), scree = rock(0x7d776d, 0x969085)
/** A hut so small that the mountain behind it looks as big as it should. */
const hut = (f: Smith, [x, y, z]: Vec, s: number, turn = 0) => f.at([x, y, z], [turn, 0, 0], () => { faces(f, stones(0x857d70, .12), hull(1.02 * s, .82 * s, -1.2 * s, -.12 * s, 0, '')); faces(f, wood(0x6f5a47), hull(.9 * s, .7 * s, -.2 * s, .42 * s, .32 * s, 'z')); roof(f, shingles(0x5b5a58, .1, true), [0, .42 * s, 0], { long: .7 * s, wide: .9 * s, rise: .4 * s, eave: .1 * s, verge: .08 * s, sag: 0, flare: 0, thick: .03, ridge: null, below: false }); f.middle(() => { faces(f, panes, [[[.455 * s, .1 * s, .08 * s], [.455 * s, .1 * s, -.08 * s], [.455 * s, .28 * s, -.08 * s], [.455 * s, .28 * s, .08 * s]]]); faces(f, stones(0x8a8274, .1), bay([-.2 * s, .4 * s, .2 * s], [.12 * s, .5 * s, .12 * s])) }) })

const mountain = (f: Smith) => {
  const steep = ridges([
    [[-.8, 1, 12.3], [-.6, -1.4, 9.0], [.3, -3.7, 9.6], [.2, -6.6, 2.4]], [[-.8, 1, 12.3], [.1, 3.2, 7.4], [.5, 4.9, 7.3], [.3, 7.2, .8]], [[-.8, 1, 12.3], [1.1, 1.6, 7.8], [2.9, 1.1, 3.6], [4.9, 1.8, .2]],
    [[.3, -3.7, 9.6], [2.1, -3.4, 4.9], [4.4, -4.5, .3]], [[.5, 4.9, 7.3], [2.3, 5.1, 3.2], [4.0, 6.0, .1]], [[-.6, -1.4, 9], [1.4, -1.0, 4.8], [3.7, -1.5, .6]], [[-.8, 1, 12.3], [-2.6, .1, 6.6], [-4.7, .5, .2]], [[.3, -3.7, 9.6], [-1.8, -4.2, 4.5], [-4.1, -4.7, .1]], [[.5, 4.9, 7.3], [-1.6, 5.1, 3.2], [-3.8, 5.8, .1]], [[-.8, 1, 12.3], [-2.3, 2.9, 6.2], [-4.0, 3.7, .8]],
  ], 2.5, .45), high = (x: number, z: number) => { const foot = (1 - Math.hypot((x - .1) / 5.1, (z - .1) / 7.5)) * 4.2 + rough(x, z, .4, 3), y = steep(x, z) + rough(x, z, .5) - 1.7 * clamp(1 - Math.abs(bumps(x * 1.15, 6, z * 1.15)) / .2) - .15 * Math.max(0, Math.hypot(x / 5, z / 7.4) - .75) * 12; return Math.max(foot, terraced(y, .95 + .1 * Math.sin(x * .6 + z * .4), .3)) }
  const hard = rock(0x63656b, 0x82848b), light = rock(0x818186, 0xa09fa2)
  relief(f, { from: [-5.2, -7.6], to: [5.5, 7.8], cell: .272, high, soft: [2], rim: 3, paints: [hard, light, snow, scree, turf], pick: ([x, y, z], n, hollow) => {
    if ((y - 6.6) * .17 + (n[1] - .4) * 1.35 + clamp(hollow, -.25, .6) * 1.3 + bumps(x * .9, 5, z * .9) * .2 > 0 && y > 3.1) return 2
    if (y < 2.6 && n[1] > .62) return y < 1.25 + bumps(x * 1.3, 2, z * 1.3) * .7 ? 4 : 3
    return Math.sin(y * 5.2 + x * .5 + bumps(x, 7, z) * 2) > .25 ? 1 : 0 } })
  strewn(high, [-4.8, -7], [5.2, 7.2], f.far > 1 ? 9 : 26, 5, (y, s) => y > .1 && y < 2.7 && s < 1.5, (at, t, k) => fir(f, needles, [at[0], at[1] - .06, at[2]], .5 + t * .55, k)); f.fine(() => strewn(high, [1.4, -6], [5, 7], 9, 8, (y, s) => y > .05 && y < 1.4 && s < 1.6, (at, t, k) => { f.rock(rock(0x74726e), at, [.16 + t * .2, .13 + t * .12, .15 + t * .16], k + 2, { fine: 0 }) }))
  f.middle(() => { const x = 3.35, z = -1.65; hut(f, [x, high(x, z) + .06, z], .56, .25) })
}
/** Beds of rock with two needles beside each other. It takes the colour of its land, so it is grey itself. */
const beds = [rock(0x7c756b, 0x8f887d), rock(0x9a9184, 0xaaa294), rock(0x68625b, 0x7a746c), rock(0x877e72, 0x978e82)]
const turned = (a: number, b: number) => Math.abs(((a - b) % TAU + TAU + PI) % TAU - PI)
/** An outline with a few deep notches worn into it. */
const notched = (r: number, wide: number, notches: readonly number[], deep = .3) => (a: number) => { let q = r / Math.hypot(Math.cos(a), Math.sin(a) / wide); for (const at of notches) q *= 1 - deep * Math.exp(-((turned(a, at) / .22) ** 2)); return q }
const apron = (rx: number, rz: number, tall: number, seed: number, cx = 0, cz = 0) => (x: number, z: number) => (1 - Math.hypot((x - cx) / rx, (z - cz) / rz)) * tall + rough(x, z, .34, seed)
const debris = (f: Smith, high: (x: number, z: number) => number, looks: readonly Paint[], from: readonly [number, number], to: readonly [number, number], many: number, seed: number) => f.middle(() => strewn(high, from, to, f.far ? Math.ceil(many * .4) : many, seed, y => y > .02 && y < 1.0, (at, t, k) => { f.rock(looks[k % looks.length], [at[0], at[1] + .02, at[2]], [.17 + t * .3, .14 + t * .22, .16 + t * .26], k + seed, { fine: 0 }) }))
const rockmount = (f: Smith) => {
  const high = apron(3.9, 6.0, 2.2, 5); relief(f, { from: [-3.8, -6.2], to: [4.2, 5.8], cell: .4, high, paints: [scree, beds[3]], pick: (v, n) => n[1] > .84 ? 0 : 1 })
  const main = notched(1, 1.15, [.5, 2.6, 4.4]), other = notched(1, 1.2, [1.2, 3.9]), low = notched(1, 1.25, [.2, 2.2, 5])
  stack(f, beds, { at: [-.2, -1.0], low: .3, high: 9.1, many: 13, round: 17, seed: 3, lean: [.15, -.2], reach: (a, t) => main(a) * (t < .55 ? lerp(1.95, 1.05, ease(t / .55)) : lerp(1.05, .34, ease((t - .55) / .45)) + .2 * Math.sin((t - .55) * 7)) })
  stack(f, beds, { at: [.1, 1.8], low: .3, high: 7.1, many: 10, round: 15, seed: 8, lean: [-.1, .25], reach: (a, t) => other(a) * (lerp(1.55, .5, ease(t)) + .16 * Math.sin(t * 8)) }); stack(f, beds, { at: [.1, -3.7], low: .1, high: 4.3, many: 7, round: 14, seed: 5, lean: [0, .3], reach: (a, t) => low(a) * lerp(1.5, .85, t) }); stack(f, beds, { at: [.3, 4.0], low: .1, high: 3.0, many: 5, round: 12, seed: 12, reach: (a, t) => other(a + 1) * lerp(1.3, .7, t) }); stack(f, beds, { at: [2.0, -.7], low: .1, high: 2.5, many: 4, round: 11, seed: 15, reach: (a, t) => low(a + 2) * lerp(1.15, .7, t) })
  debris(f, high, beds, [-3.6, -5.8], [4, 5.5], 15, 4)
}
/** A butte with a window worn through it, and a stone that looks as if it were about to fall. */
const arched = (f: Smith) => {
  const high = apron(3.9, 6.0, 1.9, 8); relief(f, { from: [-3.8, -6.2], to: [4.2, 5.8], cell: .4, high, paints: [scree, beds[3]], pick: (v, n) => n[1] > .84 ? 0 : 1 })
  const a0 = notched(1, 1.3, [.3, 2.9, 4.5]), b0 = notched(1, 1.1, [1.9, 5.3]); stack(f, beds, { at: [-.1, -2.3], low: .2, high: 7.0, many: 12, round: 20, seed: 4, lean: [.1, .35], reach: (a, t) => a0(a) * (lerp(2.0, 1.15, ease(t * 1.4)) - .25 * ease((t - .85) * 6)) }); stack(f, beds, { at: [.1, 3.5], low: .1, high: 5.0, many: 8, round: 17, seed: 9, lean: [0, -.35], reach: (a, t) => b0(a) * (lerp(1.45, .72, ease(t * 1.2)) + .28 * ease((t - .7) * 3.3)) }); stack(f, beds, { at: [2.0, -2.9], low: .1, high: 2.7, many: 4, round: 13, seed: 21, reach: (a, t) => b0(a) * lerp(1.1, .6, t) })
  // The bridge from one to the other, cut out of the same beds.
  const n = f.far ? 5 : 9, m = f.far > 1 ? 5 : 8, roll = chance(12), rows = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, w = .95 - .34 * Math.sin(t * PI), tall = 1.0 - .38 * Math.sin(t * PI); return Array.from({ length: m }, (_, k): Vec => { const a = (k + .5) / m * TAU, j = .9 + roll() * .2; return [.05 + Math.cos(a) * w * j, 5.0 + Math.sin(t * PI) * .7 - t * 1.05 + Math.sin(a) * tall * j, lerp(-1.6, 3.4, t)] }) }), bins = beds.map((): Vec[][] => []); for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const j = (k + 1) % m, y = (rows[i][k][1] + rows[i][j][1] + rows[i + 1][k][1]) / 3, bin = bins[Math.abs(Math.floor(y / .42)) % beds.length]; bin.push([rows[i][k], rows[i][j], rows[i + 1][k]], [rows[i][j], rows[i + 1][j], rows[i + 1][k]]) } bins.forEach((list, k) => faces(f, beds[k], list))
  f.rock(beds[1], [.0, 7.75, -1.9], [.66, .52, .74], 5, { rough: .16, fine: 0 }); f.rock(beds[2], [.0, 7.2, -1.95], [.3, .24, .3], 9, { fine: 0 }); debris(f, high, beds, [-3.6, -5.8], [4, 5.5], 15, 9)
}
const mesa = (f: Smith) => {
  const tones = [rock(0x856150, 0x8c6856), rock(0xa1856b, 0xa98c70), rock(0x76564a, 0x7f5e51), rock(0x93705a, 0x9d7a64)], pale = rock(0xb09a7e, 0xb9a488), sand = rock(0xa0866f, 0xab927b), high = apron(3.9, 5.8, 2.1, 4)
  relief(f, { from: [-3.8, -6.1], to: [4.2, 5.6], cell: .412, high, paints: [sand, tones[3]], pick: (v, n) => n[1] > .82 ? 0 : 1 })
  const big = notched(1, 1.42, [.35, 1.25, 2.5, 3.6, 5.2], .22), pole = notched(1, 1.05, [.8, 3.2], .2); stack(f, tones, { at: [0, -1.2], low: .2, high: 7.0, many: 12, round: 34, seed: 2, lid: pale, reach: (a, t) => big(a) * (lerp(2.95, 2.42, ease(t * 2)) + .1 * Math.sin(t * 19)) }); stack(f, tones, { at: [.3, 4.0], low: .1, high: 5.7, many: 9, round: 14, seed: 6, lid: pale, reach: (a, t) => pole(a) * (lerp(1.25, .56, ease(t * 1.35)) + .34 * ease((t - .8) * 7)) }); stack(f, tones, { at: [1.9, 2.1], low: .1, high: 2.4, many: 4, round: 11, seed: 13, lid: pale, reach: (a, t) => pole(a + 1) * lerp(1.0, .6, t) })
  f.middle(() => { const roll = chance(5); for (let k = 0; k < (f.far ? 6 : 13); k++) { const a = roll() * TAU, r = Math.sqrt(roll()) * .8; f.rock(leaf(k % 2 ? 0x66663f : 0x74704b), [Math.cos(a) * r * 2.2, 7.08, -1.2 + Math.sin(a) * r * 3.2], [.15 + roll() * .15, .12 + roll() * .1, .15 + roll() * .13], k, { fine: 0 }) } }); debris(f, high, tones, [-3.6, -5.7], [4, 5.3], 14, 6)
}
const volcano = (f: Smith) => {
  const rim = .98, mouth = (x: number, z: number) => Math.hypot(x, z), gate = (x: number, z: number) => { const a = Math.atan2(z, x), r = mouth(x, z), mid = .16 * Math.sin(r * 1.9) + .05; return Math.abs(a - mid) * r }
  const high = (x: number, z: number) => { const r = mouth(x, z), a = Math.atan2(z, x), ribs = (1 - Math.abs(Math.sin(a * 5.5 + bumps(x * .5, 1, z * .5) * 2.2))) * .6 * ease((r - 1.1) / 1.2) * ease((3.7 - r) / 1.0), out = 3.62 * Math.max(0, 1 - Math.max(0, r - rim) / 2.85) ** 1.35 + ribs - .12 * (r > 3.5 ? 1 : 0), inside = 3.62 - (1 - (r / rim) ** 2) * 1.6, notch = Math.max(0, .42 - gate(x, z)) * (r > .3 && x > 0 ? 1.7 : 0); return (r < rim ? Math.max(2.72, inside) : out) + rough(x, z, .3, 7) * (r < .75 ? .06 : ease(gate(x, z) / .45)) - notch - (r > 3.4 ? (r - 3.4) * .9 : 0) }
  const basalt = rock(0x45403f, 0x5b5350), warm = rock(0x584b46, 0x6d5c52), ash = rock(0x6f675f, 0x7c746a), lava = ember(0x8a3f24, 0xa65c30)
  relief(f, { from: [-3.75, -3.9], to: [3.8, 3.9], cell: .152, high, soft: [3], paints: [basalt, warm, ash, lava], pick: ([x, y, z], n) => { const r = mouth(x, z); return r < .72 || (x > 0 && r > .5 && r < 3.55 && gate(x, z) < .15 + .05 * Math.sin(r * 7)) ? 3 : r < 1.7 && r > .95 && n[1] > .5 ? 1 : n[1] > .82 ? 2 : Math.sin(y * 7 + bumps(x, 3, z) * 3) > .1 ? 1 : 0 } })
  f.middle(() => { strewn(high, [-3.4, -3.4], [3.5, 3.4], f.far ? 6 : 14, 2, (y, s, x, z) => y < .8 && y > -.05 && gate(x, z) > .4, (at, t, k) => { f.rock(k % 3 ? basalt : warm, at, [.1 + t * .16, .09 + t * .12, .1 + t * .14], k + 5, { fine: 0 }) }) }); f.fine(() => { for (let k = 0; k < 5; k++) { const a = k * 1.3 + 1.1, r = 2.5 + (k % 2) * .5, x = Math.cos(a) * r, z = Math.sin(a) * r, y = high(x, z); shaft(f, basalt, [x, y - .1, z], 5, [[.2, 0], [.1, .3]], { cap: false }); shaft(f, ember(0xa65428), [x, y + .12, z], 5, [[.0, 0], [.08, 0]].reverse() as [number, number][], { cap: false }) } })
}
export type { Spine, Paint }

export const PEAKS: Record<string, readonly Model[]> = {
  mountain: several('mountain', [mountain], { fine: .9 }), rockmount: several('rockmount', [rockmount, arched], { fine: .9 }), mesa: several('mesa', [mesa], { fine: .9 }), volcano: several('volcano', [volcano], { fine: 1.2 }),
}
