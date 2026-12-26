// What lies about on the ground: gravel that wheels push to the side of a road, twigs and ferns under the trees, rubble at the foot of a
// rock, driftwood on a shore. Nothing lies anywhere without having come from somewhere.
import { chance } from '../../interstellar-defense/art/forge'
import { PAD_RADIUS } from '../../hero-towers/geo'
import type { Biome, Decor } from '../../hero-towers/types'
import { bone, gem, lamp, leaf, matt, type Paint, plain, rock, shade, type Smith, type Vec, wood } from '../art/smith'
import { type Model, thing } from './cast'
import type { Chart } from './chart'

const { cos, sin, floor, min, sqrt, hypot } = Math, FULL = Math.PI * 2
/** From far away nobody sees them; a single small stone keeps the place. */
const small = (name: string, make: (f: Smith, roll: () => number) => void, looks = 3) => Array.from({ length: looks }, (_, k) => thing(`${name} ${k}`, f => { f.middle(() => make(f, chance(k * 31 + 7))); if (f.far > 1) f.gem(plain(0x6c665a), [0, 0, 0], .03, .03, { sides: 3 }) }, { fine: .8 }))

const gravel = (low: number, high = shade(low, 1.35)) => small('gravel ' + low, (f, roll) => { for (let k = 0; k < 6; k++) { const a = roll() * FULL, r = .06 + sqrt(roll()) * .34, s = .035 + roll() * roll() * .085; f.rock(rock(low, high), [cos(a) * r, s * .35, sin(a) * r], [s * 1.25, s * .85, s], floor(roll() * 99), { rough: .3, turn: [a * 3, 0, 0] }) } }, 4)
const rubble = (low: number, high = shade(low, 1.35)) => small('rubble ' + low, (f, roll) => { for (let k = 0; k < 5; k++) { const a = roll() * FULL, r = k ? .16 + roll() * .3 : 0, s = k ? .06 + roll() * .08 : .15; f.rock(rock(low, high), [cos(a) * r, s * .4, sin(a) * r], [s * 1.2, s * .9, s], floor(roll() * 99), { rough: .32, turn: [a * 3, 0, 0] }) } })
const twigs = (tone: number) => small('twigs ' + tone, (f, roll) => { for (let k = 0; k < 3; k++) { const a = roll() * FULL, l = .16 + roll() * .24, x = (roll() - .5) * .3, z = (roll() - .5) * .3, c = cos(a), s = sin(a); f.bent(wood(tone), [[x - c * l, .015, z - s * l], [x, .045, z], [x + c * l * .8, .02, z + s * l * .8 + .05]], .017, { round: 4 }); if (k < 2) f.bent(wood(tone), [[x, .04, z], [x + c * .06 - s * .1, .06, z + s * .06 + c * .1]], .011, { round: 3 }) } })
const fern = (low: number, high: number) => small('fern ' + low, (f, roll) => { const n = 7; for (let k = 0; k < n; k++) { const a = k / n * FULL + roll() * .5, l = .26 + roll() * .16, up = .2 + roll() * .1, c = cos(a), s = sin(a), w = .06 + roll() * .02, look = leaf(low, high); f.sheet(look, [0, .3, .62, 1].map((t): Vec[] => { const r = t * l, h = up * sin(t * 2.2) * 1.15, q = w * (t < .05 ? .25 : t > .95 ? .08 : 1 - (t - .3) ** 2); return [[c * r - s * q, h - .012, s * r + c * q], [c * r, h + .012, s * r], [c * r + s * q, h - .012, s * r - c * q]] })) } })
const dock = (low: number, high: number) => small('dock ' + low, (f, roll) => { for (let k = 0; k < 5; k++) { const a = k * 1.26 + roll() * .6, l = .15 + roll() * .12, c = cos(a), s = sin(a), w = .075 + roll() * .035; f.sheet(leaf(low, high), [[0, .02, .3], [.45, .1, 1], [.85, .085, .75], [1.05, .05, .1]].map(([t, h, q]): Vec[] => { const r = t * l; return [[c * r - s * w * q, h + .02, s * r + c * w * q], [c * r, h, s * r], [c * r + s * w * q, h + .02, s * r - c * w * q]] })) } })
const caps = (tone: number, spots = true, glow?: Paint) => small('caps ' + tone, (f, roll) => { for (let k = 0; k < 4; k++) { const a = roll() * FULL, r = k ? .08 + roll() * .13 : 0, h = .07 + roll() * .09, w = .045 + h * .32, x = cos(a) * r, z = sin(a) * r; f.rod(bone(0xe4dac4), [x, 0, z], .014, .011, h, { round: 5 }); f.turned(glow ?? matt(tone), [x, h - .01, z], [[w, 0], [w * .9, w * .34], [w * .5, w * .66], [0, w * .74]], { round: 7 }); if (spots) f.fine(() => f.around(3, w * .55, ([px, , pz]) => f.ball(plain(0xe8e0d0), [x + px, h + w * .48, z + pz], [.009, .006, .009], { round: 4 }), roll())) } })
const drift = small('driftwood', (f, roll) => { const a = roll() * FULL, c = cos(a), s = sin(a); f.bent(wood(0x9a8e7c, 0xb4a894), [[-.42 * c, .05, -.42 * s], [0, .07, .05], [.4 * c, .06, .4 * s], [.52 * c + .05, .13, .52 * s]], .05, { round: 6 }); f.bent(wood(0x8e8270), [[.1 * c, .07, .1 * s], [.1 * c - s * .16, .16, .1 * s + c * .16]], .022, { round: 4 }) })
const bones = small('bones', (f, roll) => { const look = bone(0xd6ccb0); for (let k = 0; k < 4; k++) { const x = -.18 + k * .11, h = .16 - Math.abs(k - 1.5) * .025; f.both(() => f.bent(look, [[x, .01, .015], [x, h * .7, .1], [x + .02, h, .06]], .014, { round: 4 })) } f.bent(look, [[-.26, .02, 0], [0, .03, .01], [.24, .02, 0]], .02, { round: 4 }); if (roll() < .7) { f.ball(look, [.36, .055, .03], [.075, .058, .06], { round: 7 }); f.fine(() => f.both(() => f.ball(plain(0x2a241c), [.395, .065, .058], [.016, .018, .012], { round: 5 }))) } })
const snowheap = small('snow heap', (f, roll) => { for (let k = 0; k < 3; k++) { const a = roll() * FULL, r = k ? .2 : 0, s = .2 - k * .045; f.ball(matt(0xd2dee9, 0xe6eef6), [cos(a) * r, .0, sin(a) * r], [s * 1.35, s * .5, s], { round: 9, turn: [a, 0, 0] }) } })
const shards = (tone: number, glow = 0) => small('shards ' + tone, (f, roll) => { for (let k = 0; k < 5; k++) { const a = roll() * FULL, r = k ? .05 + roll() * .13 : 0; f.gem(glow ? lamp(tone, glow) : gem(tone), [cos(a) * r, -.01, sin(a) * r], .022 + roll() * .022, .1 + roll() * .16, { sides: 5, foot: .02, turn: [a, -.3 - roll() * .4, 0] }) } })
const cinders = small('cinders', (f, roll) => { for (let k = 0; k < 6; k++) { const a = roll() * FULL, r = sqrt(roll()) * .32, s = .04 + roll() * .07; f.rock(k % 3 === 2 ? lamp(0xb8482a, .7) : rock(0x2c2524, 0x4a3f3b), [cos(a) * r, s * .3, sin(a) * r], [s * 1.2, s * .8, s], floor(roll() * 99), { rough: .35 }) } })
const fallen = (tones: readonly number[]) => small('leaves ' + tones[0], (f, roll) => { for (let k = 0; k < 9; k++) { const a = roll() * FULL, r = sqrt(roll()) * .42, b = roll() * FULL, x = cos(a) * r, z = sin(a) * r, l = .045 + roll() * .02; f.blade(plain(tones[k % tones.length]), [x - cos(b) * l, .012, z - sin(b) * l], [x + cos(b) * l, .02 + roll() * .02, z + sin(b) * l], .035, .3) } })

/** By the kind of land: what lies beside roads, under trees, at the foot of rocks, by the water and near the gates of the enemy. */
interface Lot { road: readonly (readonly Model[])[]; tree: readonly (readonly Model[])[]; rock: readonly (readonly Model[])[]; shore: readonly (readonly Model[])[]; open: readonly (readonly Model[])[] }
let lots: Partial<Record<Biome, Lot>> | undefined
const lot = (biome: Biome): Lot => {
  const all = lots ??= {}, grey = gravel(0x7d786c)
  return all[biome] ??= biome === 'desert' ? { road: [gravel(0xa98a5e), twigs(0x8c7450)], tree: [twigs(0x8c7450), fallen([0x9a8a4c, 0xb0a064])], rock: [rubble(0xa27a52)], shore: [gravel(0xa98a5e), drift], open: [bones, gravel(0xa98a5e)] }
    : biome === 'snow' ? { road: [gravel(0x7c8692), snowheap], tree: [snowheap, twigs(0x5e5048)], rock: [rubble(0x7e8894), snowheap], shore: [shards(0xbfe0f2), snowheap], open: [snowheap, shards(0xbfe0f2)] }
      : biome === 'volcano' ? { road: [gravel(0x4a3f3b), cinders], tree: [twigs(0x3c322e), cinders], rock: [cinders, rubble(0x443936)], shore: [cinders], open: [cinders, bones] }
        : biome === 'shadow' ? { road: [gravel(0x5a5666), twigs(0x453c42)], tree: [caps(0x7a6a9a, true), twigs(0x453c42), fern(0x3f4e4c, 0x64786a)], rock: [rubble(0x5a5666), caps(0x8a7ab4, false, lamp(0x8f82c4, .55))], shore: [caps(0x7a6a9a), twigs(0x453c42)], open: [bones, caps(0x7a6a9a)] }
          : biome === 'crystal' ? { road: [gravel(0x7a7690), shards(0xa294dc)], tree: [fern(0x4c6a62, 0x7c9a86), twigs(0x5c5058)], rock: [shards(0xa294dc, .45), rubble(0x7a7690)], shore: [shards(0x9cc4dc), gravel(0x7a7690)], open: [shards(0xa294dc), dock(0x55766a, 0x86a68e)] }
            : biome === 'swamp' ? { road: [gravel(0x6e6a58), twigs(0x57493a)], tree: [fern(0x46603a, 0x74884e), caps(0x9a6a4a), twigs(0x57493a)], rock: [rubble(0x6e6a58), fern(0x46603a, 0x74884e)], shore: [dock(0x4c6a3e, 0x7e9258), drift], open: [fern(0x46603a, 0x74884e), caps(0x9a6a4a)] }
              : biome === 'storm' ? { road: [grey, twigs(0x6a5a48)], tree: [twigs(0x6a5a48), fern(0x4a6640, 0x7a9058)], rock: [rubble(0x77766f)], shore: [drift, grey], open: [grey, dock(0x4f6c42, 0x82985c)] }
                : { road: [grey, grey, twigs(0x6a5038)], tree: [fern(0x48693a, 0x7c9850), twigs(0x6a5038), caps(0xa84a38), fallen([0xb08a48, 0x9a6a3a, 0xc0a058])], rock: [rubble(0x807c70), fern(0x48693a, 0x7c9850)], shore: [grey, drift, dock(0x4e7040, 0x86a05a)], open: [dock(0x4e7040, 0x86a05a), fern(0x48693a, 0x7c9850)] }
}
const TREES = /^(oak|maple|appletree|pine|snowpine|palm|deadtree|willow|worldtree|eldertree)$/, ROCKS = /^(rock|crag|cliff|hoodoo|mesa|stalagmite|lavarock|menhir|crystal|bigcrystal)$/

/** Finds a place for everything; `much` is 1 for all of it. */
export function litter(chart: Chart, much: number): { decor: Decor; own: Model }[] {
  const { map } = chart, roll = chance(map.width * 31 + map.pads.length * 7 + Math.round(map.paths[0][0].z * 13)), kinds = lot(map.biome), list: { decor: Decor; own: Model }[] = []
  const lay = (from: readonly (readonly Model[])[], x: number, z: number, scale: number, low = -.3) => {
    const k = chart.index(x, z); if (k < 0 || chart.shore[k] < .08 || chart.road[k] < low || chart.over[k * 4 + 3] > .8 || map.pads.some(p => hypot(p.x - x, p.z - z) < PAD_RADIUS + .4) || hypot(map.castle.x - x, map.castle.z - z) < 3) return
    const kind = from[floor(roll() * from.length)], own = kind[floor(roll() * kind.length)], l = .86 + roll() * .28; list.push({ decor: { model: own.name, x, z, rot: roll() * FULL, scale, y: chart.height(x, z) - .01, tint: [l, l, l] }, own })
  }
  const into = (x: number, z: number, rim: number) => x > -rim && z > -rim && x < map.width + rim && z < map.height + rim, times = (n: number) => { const v = n * much; return floor(v) + (roll() < v % 1 ? 1 : 0) }
  for (const path of map.paths) for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], l = hypot(b.x - a.x, b.z - a.z); if (l < .01 || !into(a.x, a.z, 3)) continue
    for (let n = times(l * .62); n > 0; n--) { const t = roll(), side = roll() < .5 ? -1 : 1; let d = .8; const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, nx = -(b.z - a.z) / l * side, nz = (b.x - a.x) / l * side; for (; d < 2.6; d += .15) { const k = chart.index(x + nx * d, z + nz * d); if (k < 0 || chart.road[k] > -.05) break } d += roll() * .4 - .1; lay(kinds.road, x + nx * d, z + nz * d, .8 + roll() * .5) }
  }
  for (const d of chart.decor) {
    const tree = TREES.test(d.model), stone = !tree && ROCKS.test(d.model); if (!tree && !stone || !into(d.x, d.z, 5)) continue
    for (let n = times(tree ? .8 : .7); n > 0; n--) { const a = roll() * FULL, r = d.scale * (tree ? .5 + roll() * .8 : .7 + roll() * .45); lay(tree ? kinds.tree : kinds.rock, d.x + cos(a) * r, d.z + sin(a) * r, .85 + roll() * .5, .12) }
  }
  const area = (map.width + 6) * (map.height + 6); for (let n = floor(area * .16 * much); n > 0; n--) { const x = -3 + roll() * (map.width + 6), z = -3 + roll() * (map.height + 6), k = chart.index(x, z); if (k < 0) continue; const s = chart.shore[k]; if (s > .1 && s < .9) { if (roll() < .55) lay(kinds.shore, x, z, .85 + roll() * .4, .1) } else if (chart.road[k] > 1.2 && roll() < .3) lay(kinds.open, x, z, .85 + roll() * .5, .3) }
  // Under four hundred is enough for any map.
  while (list.length > 420 * min(1, much + .1)) list.splice(floor(roll() * list.length), 1)
  return list
}
