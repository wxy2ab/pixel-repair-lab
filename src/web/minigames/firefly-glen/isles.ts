// The five isles that drift in as the town grows. Each has room for one main building, four workshops and three homes.
// Metres on the same map as the valley: x to the east, z towards the viewer.
import { ease, mix, noise } from './maths'
import { T, type Text } from './words'
import type { Plot, SpotKind, WorkId, XZ } from './world'

export type LandId = 'glen' | 'wish' | 'herb' | 'mount' | 'haven' | 'star'
export type Isle = {
  id: Exclude<LandId, 'glen'>; name: Text
  /** Middle, half axes and height of the meadow. */
  x: number; z: number; rx: number; rz: number; y: number
  /** The bridge that leads there, its two ends, and the building the isle is known for. */
  span: WorkId; from: XZ; to: XZ; main: WorkId
  /** Where people come together on this isle. */
  court: XZ & { r: number; node: string }
}
export const ISLES: readonly Isle[] = [
  { id: 'wish', name: T('听愿岛', 'Wishing Isle'), x: -62, z: 3, rx: 20.5, rz: 16.5, y: 1.1, span: 'spanwish', from: { x: -33.2, z: 3.5 }, to: { x: -43.4, z: 3.4 }, main: 'shrine', court: { x: -62, z: 3.4, r: 3.3, node: 'wcourt' } },
  { id: 'herb', name: T('百草岛', 'Herb Isle'), x: 62, z: 2, rx: 20.5, rz: 16.5, y: 1.4, span: 'spanherb', from: { x: 33.2, z: 2.6 }, to: { x: 43.4, z: 2.8 }, main: 'healtree', court: { x: 62, z: 3.2, r: 3.3, node: 'hcourt' } },
  { id: 'mount', name: T('四季峰', 'Season Peak'), x: 4, z: -53, rx: 22, rz: 16.5, y: 4.8, span: 'spanmount', from: { x: 8, z: -26.2 }, to: { x: 7.4, z: -38.2 }, main: 'temple', court: { x: 4, z: -48.6, r: 3.5, node: 'mcourt' } },
  { id: 'haven', name: T('云港', 'Cloud Haven'), x: 66, z: -42, rx: 20, rz: 15.5, y: .8, span: 'spanhaven', from: { x: 65.6, z: -13.2 }, to: { x: 66, z: -28 }, main: 'beacon', court: { x: 64, z: -40.6, r: 3.4, node: 'ncourt' } },
  { id: 'star', name: T('星屿', 'Star Isle'), x: -62, z: -42, rx: 19, rz: 15.5, y: 6.2, span: 'spanstar', from: { x: -57.4, z: -12.4 }, to: { x: -59.6, z: -28 }, main: 'dome', court: { x: -62, z: -39.8, r: 3.3, node: 'scourt' } },
]
export const isleById = new Map(ISLES.map(i => [i.id, i]))

const plot = (id: string, work: Plot['work'], x: number, z: number, face: number, w: number, d: number, gate: string): Plot => ({ id, work, x, z, face, w, d, gate })
export const ISLE_PLOTS: readonly Plot[] = [
  // Wishing Isle: willows round a lily pond.
  plot('shrine', 'shrine', -62, -5.2, 0, 6.6, 5.6, 'wcourt'), plot('loom', 'loom', -51.6, -4, -12, 4.6, 4.2, 'wcross'), plot('inn', 'inn', -52.4, 11, -34, 5.2, 4.6, 'wcross'), plot('lanterns', 'lanterns', -71.6, -6, 20, 4.4, 4, 'wnorth'), plot('post', 'post', -77, .2, 58, 4.2, 4, 'wnorth'),
  plot('h11', 'home', -47.1, -1, -20, 4.4, 4, 'wgate'), plot('h12', 'home', -67.6, 15, 54, 4.4, 4, 'wsouth'), plot('h13', 'home', -57.5, 15.8, -58, 4.4, 4, 'wsouth'),
  // Herb Isle: beds of herbs, an orchard on the sunny side.
  plot('healtree', 'healtree', 62, -5.6, 0, 6.4, 6, 'hcourt'), plot('herbalist', 'herbalist', 51.6, -4.2, 14, 4.6, 4.2, 'hcross'), plot('orchard', 'orchard', 72.4, 11.6, -48, 4.6, 4, 'heast'), plot('jam', 'jam', 52.6, 11.2, 30, 4.6, 4.2, 'hcross'), plot('dairy', 'dairy', 77.4, .8, -60, 4.6, 4.2, 'heast'),
  plot('h14', 'home', 46.5, -2.4, 20, 4.4, 4, 'hgate'), plot('h15', 'home', 61.3, 15.4, 58, 4.4, 4, 'hsouth'), plot('h16', 'home', 73.6, -7.2, -24, 4.4, 4, 'hnorth'),
  // Season Peak: tea on the slope, pines behind, the temple on top.
  plot('temple', 'temple', 4, -60.6, 0, 7.6, 6, 'mcourt'), plot('teagarden', 'teagarden', -11, -55.2, 30, 5, 4.4, 'mwest'), plot('mason', 'mason', 16, -42.7, -34, 4.6, 4.2, 'meast'), plot('music', 'music', -6, -42.4, 26, 4.6, 4.2, 'mcross'), plot('museum', 'museum', 18.8, -56, -30, 5, 4.6, 'meast'),
  plot('h17', 'home', -12.2, -48, 42, 4.4, 4, 'mwest'), plot('h18', 'home', 20.3, -49.2, -62, 4.4, 4, 'meast'), plot('h19', 'home', -4.4, -56.6, 16, 4.4, 4, 'mwest'),
  // Cloud Haven: wharves along the front, the light on the headland.
  plot('beacon', 'beacon', 79.4, -46, -32, 5, 5, 'neast'), plot('boatyard', 'boatyard', 54.2, -35, 22, 5.2, 4.4, 'nwest'), plot('glass', 'glass', 55.6, -48, 16, 4.6, 4.2, 'nwest'), plot('bazaar', 'bazaar', 64.6, -50.6, 0, 5.4, 4.4, 'nnorth'), plot('noodle', 'noodle', 72.4, -34.2, -24, 4.8, 4.2, 'ncross'),
  plot('h20', 'home', 49.4, -41.4, 52, 4.4, 4, 'nwest'), plot('h21', 'home', 73, -52, -16, 4.4, 4, 'neast'), plot('h22', 'home', 80, -37.8, -56, 4.4, 4, 'neast'),
  // Star Isle: silver grass, pale stones and the great dome.
  plot('dome', 'dome', -62, -48.8, 0, 7, 6.6, 'scourt'), plot('clock', 'clock', -52, -47.4, -20, 4.4, 4.2, 'seast'), plot('theatre', 'theatre', -72.4, -46.4, 24, 5.4, 5, 'swest'), plot('academy', 'academy', -51.1, -33.7, -30, 5, 4.6, 'seast'), plot('moongarden', 'moongarden', -71.6, -33, 28, 4.6, 4, 'swest'),
  plot('h23', 'home', -76.4, -39, 60, 4.4, 4, 'swest'), plot('h24', 'home', -46.4, -40.6, -62, 4.4, 4, 'seast'), plot('h25', 'home', -64.6, -31, 34, 4.4, 4, 'scross'),
]

export const ISLE_NODES: Readonly<Record<string, XZ>> = {
  wgate: { x: -44.4, z: 3.4 }, wcross: { x: -51.4, z: 3.2 }, wcourt: { x: -62, z: 3.4 }, wnorth: { x: -70.2, z: -.6 }, wpond: { x: -69.6, z: 6 }, wsouth: { x: -62, z: 11 }, wback: { x: -56.6, z: -5 }, wpier: { x: -57.4, z: -11.4 },
  hgate: { x: 44.4, z: 2.8 }, hcross: { x: 51.4, z: 3 }, hcourt: { x: 62, z: 3.2 }, hnorth: { x: 69.4, z: -2.6 }, heast: { x: 71.4, z: 5.2 }, hsouth: { x: 61, z: 10.4 }, hpier: { x: 65.8, z: -12.2 },
  mgate: { x: 7.4, z: -39.2 }, mcross: { x: 3.4, z: -42.6 }, mcourt: { x: 4, z: -48.6 }, mwest: { x: -7.2, z: -48.2 }, meast: { x: 14.6, z: -48.4 },
  ngate: { x: 66, z: -29 }, ncross: { x: 65, z: -34.2 }, ncourt: { x: 64, z: -40.6 }, nwest: { x: 55.6, z: -40.2 }, neast: { x: 73.2, z: -43 }, nnorth: { x: 64.4, z: -46 },
  sgate: { x: -59.6, z: -29 }, scross: { x: -59.8, z: -34 }, scourt: { x: -62, z: -39.8 }, swest: { x: -70.8, z: -39.4 }, seast: { x: -52.8, z: -39.6 },
}
export const ISLE_ROADS: readonly { a: string; b: string; wide: number; plot?: WorkId; bend?: number }[] = [
  { a: 'westend', b: 'wgate', wide: 1.5, plot: 'spanwish' }, { a: 'wgate', b: 'wcross', wide: 1.7, bend: .3 }, { a: 'wcross', b: 'wcourt', wide: 1.9, bend: -.3 }, { a: 'wcourt', b: 'wnorth', wide: 1.5, bend: .4 }, { a: 'wcourt', b: 'wpond', wide: 1.4, bend: -.3 }, { a: 'wnorth', b: 'wpond', wide: 1.1, bend: .8 }, { a: 'wcourt', b: 'wsouth', wide: 1.6, bend: .3 }, { a: 'wcross', b: 'wback', wide: 1.2, bend: -.7 }, { a: 'wback', b: 'wpier', wide: 1.2, plot: 'spanstar' },
  { a: 'eastend', b: 'hgate', wide: 1.5, plot: 'spanherb' }, { a: 'hgate', b: 'hcross', wide: 1.7, bend: -.3 }, { a: 'hcross', b: 'hcourt', wide: 1.9, bend: .3 }, { a: 'hcourt', b: 'hnorth', wide: 1.5, bend: -.5 }, { a: 'hcourt', b: 'heast', wide: 1.6, bend: .4 }, { a: 'hnorth', b: 'heast', wide: 1.1, bend: .6 }, { a: 'hcourt', b: 'hsouth', wide: 1.6, bend: -.3 }, { a: 'hnorth', b: 'hpier', wide: 1.2, bend: .5, plot: 'spanhaven' },
  { a: 'northend', b: 'mgate', wide: 1.5, plot: 'spanmount' }, { a: 'mgate', b: 'mcross', wide: 1.6, bend: -.4 }, { a: 'mcross', b: 'mcourt', wide: 1.9, bend: .2 }, { a: 'mcourt', b: 'mwest', wide: 1.5, bend: -.4 }, { a: 'mcourt', b: 'meast', wide: 1.5, bend: .4 },
  { a: 'hpier', b: 'ngate', wide: 1.5, plot: 'spanhaven' }, { a: 'ngate', b: 'ncross', wide: 1.8 }, { a: 'ncross', b: 'ncourt', wide: 2, bend: .3 }, { a: 'ncourt', b: 'nwest', wide: 1.7, bend: -.3 }, { a: 'ncourt', b: 'neast', wide: 1.7, bend: .4 }, { a: 'ncourt', b: 'nnorth', wide: 1.7 }, { a: 'nnorth', b: 'neast', wide: 1.2, bend: -.8 },
  { a: 'wpier', b: 'sgate', wide: 1.5, plot: 'spanstar' }, { a: 'sgate', b: 'scross', wide: 1.6 }, { a: 'scross', b: 'scourt', wide: 1.8, bend: -.3 }, { a: 'scourt', b: 'swest', wide: 1.5, bend: .4 }, { a: 'scourt', b: 'seast', wide: 1.5, bend: -.4 },
]
export const ISLE_SPOTS: readonly (XZ & { id: string; kind: SpotKind; gate: string; face?: number })[] = [
  { id: 'w1', kind: 'main', x: -62, z: -.8, gate: 'wcourt', face: 180 }, { id: 'w2', kind: 'fish', x: -70.6, z: 9.6, gate: 'wpond', face: -90 }, { id: 'w3', kind: 'view', x: -80.2, z: 5.6, gate: 'wpond' }, { id: 'w4', kind: 'play', x: -56.6, z: 4.9, gate: 'wcourt' }, { id: 'w5', kind: 'bench', x: -66.4, z: 8.6, gate: 'wpond' }, { id: 'w6', kind: 'kite', x: -46.3, z: 9, gate: 'wgate' }, { id: 'w7', kind: 'picnic', x: -74.6, z: 5.2, gate: 'wpond' }, { id: 'w8', kind: 'garden', x: -56.8, z: .2, gate: 'wcourt' },
  { id: 'e1', kind: 'main', x: 62, z: -.6, gate: 'hcourt', face: 180 }, { id: 'e2', kind: 'garden', x: 56.6, z: 6.6, gate: 'hcross' }, { id: 'e3', kind: 'view', x: 80, z: 6.8, gate: 'heast' }, { id: 'e4', kind: 'play', x: 68.6, z: 7, gate: 'hcourt' }, { id: 'e5', kind: 'bench', x: 57.3, z: -1.5, gate: 'hcross' }, { id: 'e6', kind: 'picnic', x: 67.6, z: 13, gate: 'heast' }, { id: 'e7', kind: 'forest', x: 78, z: -5.4, gate: 'hnorth' }, { id: 'e8', kind: 'paint', x: 47.7, z: 9.6, gate: 'hgate' },
  { id: 'm1', kind: 'main', x: 4, z: -53.4, gate: 'mcourt', face: 180 }, { id: 'm2', kind: 'view', x: -4.1, z: -39.7, gate: 'mcross' }, { id: 'm3', kind: 'bench', x: 9.4, z: -51, gate: 'mcourt' }, { id: 'm4', kind: 'play', x: -.8, z: -45.8, gate: 'mcross' }, { id: 'm5', kind: 'forest', x: 13, z: -63, gate: 'meast' }, { id: 'm6', kind: 'garden', x: -12.8, z: -51.2, gate: 'mwest' }, { id: 'm7', kind: 'paint', x: 19.5, z: -44.2, gate: 'meast' }, { id: 'm8', kind: 'kite', x: 10.6, z: -43.6, gate: 'mgate' },
  { id: 'n1', kind: 'main', x: 76.6, z: -41.6, gate: 'neast', face: 180 }, { id: 'n2', kind: 'fish', x: 60.4, z: -28.6, gate: 'ngate', face: 0 }, { id: 'n3', kind: 'view', x: 83.4, z: -42.2, gate: 'neast' }, { id: 'n4', kind: 'play', x: 68.5, z: -37.8, gate: 'ncourt' }, { id: 'n5', kind: 'bench', x: 61.6, z: -36.4, gate: 'ncross' }, { id: 'n6', kind: 'fish', x: 73, z: -28.8, gate: 'ngate', face: 0 }, { id: 'n7', kind: 'kite', x: 59.1, z: -44.9, gate: 'ncourt' }, { id: 'n8', kind: 'picnic', x: 69.6, z: -47, gate: 'nnorth' },
  { id: 's1', kind: 'main', x: -62, z: -43.8, gate: 'scourt', face: 180 }, { id: 's2', kind: 'view', x: -44.6, z: -46, gate: 'seast' }, { id: 's3', kind: 'garden', x: -64.6, z: -36.4, gate: 'scourt' }, { id: 's4', kind: 'bench', x: -57.5, z: -35.1, gate: 'scross' }, { id: 's5', kind: 'play', x: -57.5, z: -42.4, gate: 'scourt' }, { id: 's6', kind: 'forest', x: -78, z: -45.6, gate: 'swest' }, { id: 's7', kind: 'picnic', x: -46.1, z: -36.4, gate: 'seast' }, { id: 's8', kind: 'view', x: -74.6, z: -30.5, gate: 'swest' },
]
/** Corners kept free for something pretty. `big` ones have room for a fountain or a tree. */
export const ISLE_SLOTS: readonly (XZ & { id: string; face: number; big?: boolean; gate: string })[] = [
  { id: 'w-a', x: -65.3, z: -.5, face: 20, gate: 'wcourt' }, { id: 'w-b', x: -58, z: 7.4, face: -20, big: true, gate: 'wcourt' }, { id: 'w-c', x: -50, z: 1.2, face: 0, gate: 'wcross' }, { id: 'w-d', x: -65.6, z: 11.4, face: 10, gate: 'wsouth' }, { id: 'w-e', x: -74.8, z: -3.6, face: 30, gate: 'wnorth' }, { id: 'w-f', x: -47.6, z: 6.4, face: -30, big: true, gate: 'wgate' }, { id: 'w-g', x: -58, z: 12.2, face: 0, gate: 'wsouth' },
  { id: 'e-a', x: 58.2, z: .4, face: 20, gate: 'hcourt' }, { id: 'e-b', x: 65.8, z: 7.2, face: -20, big: true, gate: 'hcourt' }, { id: 'e-c', x: 48.3, z: .8, face: 0, gate: 'hgate' }, { id: 'e-d', x: 57.4, z: 9.4, face: 10, gate: 'hsouth' }, { id: 'e-e', x: 73, z: -1.6, face: -30, gate: 'hnorth' }, { id: 'e-f', x: 47.4, z: 6.8, face: 30, big: true, gate: 'hgate' }, { id: 'e-g', x: 65.6, z: 12, face: 0, gate: 'hsouth' },
  { id: 'm-a', x: -.4, z: -51.8, face: 14, gate: 'mcourt' }, { id: 'm-b', x: 8.5, z: -45.8, face: -20, big: true, gate: 'mcourt' }, { id: 'm-c', x: 11.4, z: -40.6, face: 0, gate: 'mgate' }, { id: 'm-d', x: -10, z: -50.8, face: 20, gate: 'mwest' }, { id: 'm-e', x: 17.8, z: -51.6, face: -30, gate: 'meast' }, { id: 'm-f', x: -10, z: -44.4, face: 30, big: true, gate: 'mwest' }, { id: 'm-g', x: .2, z: -39.6, face: 0, gate: 'mcross' },
  { id: 'n-a', x: 60, z: -43, face: 14, gate: 'ncourt' }, { id: 'n-b', x: 70.9, z: -39.5, face: -20, big: true, gate: 'ncourt' }, { id: 'n-c', x: 61.4, z: -31.8, face: 0, gate: 'ngate' }, { id: 'n-d', x: 52.4, z: -43.8, face: 20, gate: 'nwest' }, { id: 'n-e', x: 75.1, z: -38.2, face: -30, gate: 'neast' }, { id: 'n-f', x: 59, z: -37.6, face: 30, big: true, gate: 'nwest' }, { id: 'n-g', x: 69.4, z: -31, face: 0, gate: 'ngate' },
  { id: 's-a', x: -66, z: -42.6, face: 14, gate: 'scourt' }, { id: 's-b', x: -54.7, z: -42.3, face: -20, big: true, gate: 'scourt' }, { id: 's-c', x: -55.9, z: -31.4, face: 0, gate: 'sgate' }, { id: 's-d', x: -74, z: -42, face: 20, gate: 'swest' }, { id: 's-e', x: -49.4, z: -42.6, face: -30, gate: 'seast' }, { id: 's-f', x: -67.4, z: -36.2, face: 30, big: true, gate: 'swest' }, { id: 's-g', x: -55.6, z: -36, face: 0, gate: 'scross' },
]

// ---- Ground ----------------------------------------------------------------------------------------------------------
/** The lily pond on the Wishing Isle; its water lies a little below the meadow. */
export const POND = { x: -75, z: 9.8, rx: 4, rz: 3, y: .62 } as const
const bump = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) => { const d = Math.hypot((x - cx) / rx, (z - cz) / rz); return d >= 1 ? 0 : (1 - d * d) ** 2 }
const SHAPE: Readonly<Record<Isle['id'], number>> = { wish: .4, herb: 2.1, mount: 3.7, haven: 5.2, star: 1.2 }
/** How far the rim lies from the middle in some direction, as a share of the half axes. */
export const rimOf = (isle: Isle, angle: number) => { const s = SHAPE[isle.id]; return 1 + .035 * Math.sin(angle * 3 + s) + .028 * Math.sin(angle * 5 + s * 2.3) + .014 * Math.sin(angle * 9 + s * 5.1) }
/** Zero in the middle of an isle, one at its rim. */
export const rimShare = (isle: Isle, x: number, z: number) => { const u = (x - isle.x) / isle.rx, v = (z - isle.z) / isle.rz; return Math.hypot(u, v) / rimOf(isle, Math.atan2(v, u)) }
export const isleAt = (x: number, z: number, reach = 1): Isle | undefined => ISLES.find(i => Math.abs(x - i.x) < i.rx * 1.12 * reach && Math.abs(z - i.z) < i.rz * 1.12 * reach && rimShare(i, x, z) <= reach)
function rough(isle: Isle, x: number, z: number) {
  let h = isle.y + .5 * (noise(x * .13 + 5, z * .13 + 11) - .5) + .3 * (noise(x * .31, z * .31 + 3) - .5)
  if (isle.id === 'herb') h += 1.1 * bump(x, z, 72, -6, 12, 9) + .5 * bump(x, z, 72, 13, 9, 7)
  if (isle.id === 'mount') h += 3.1 * ease(-52.6, -57.4, z) * ease(15, 8, Math.abs(x - 4)) + 1.5 * bump(x, z, -13, -57, 11, 9) + 1.1 * bump(x, z, 19, -57, 9, 8) + 3.4 * bump(x, z, 5, -68.5, 16, 7)
  if (isle.id === 'haven') h += 2.1 * bump(x, z, 80.5, -47, 7.5, 7) + .5 * bump(x, z, 62, -53, 12, 7)
  if (isle.id === 'star') h += .9 * bump(x, z, -62, -49, 9, 8) + .5 * bump(x, z, -76, -46, 8, 8)
  return h
}
type Flat = { x: number; z: number; r: number; soft: number; y: number }
const flats = new Map<Isle['id'], Flat[]>()
const flatsOf = (isle: Isle) => {
  let list = flats.get(isle.id); if (list) return list
  list = ISLE_PLOTS.filter(p => rimShare(isle, p.x, p.z) < 1 && Math.abs(p.x - isle.x) < isle.rx).map(p => ({ x: p.x, z: p.z, r: Math.max(p.w, p.d) * .62, soft: 1.6, y: rough(isle, p.x, p.z) }))
  list.push({ x: isle.court.x, z: isle.court.z, r: isle.court.r, soft: 2, y: rough(isle, isle.court.x, isle.court.z) }); flats.set(isle.id, list); return list
}
export function isleY(isle: Isle, x: number, z: number) {
  let h = rough(isle, x, z)
  for (const f of flatsOf(isle)) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + f.soft) h = mix(f.y, h, ease(f.r, f.r + f.soft, d)) }
  if (isle.id === 'wish') { const d = Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz); if (d < 1.35) h = mix(POND.y - 1.1, h, ease(.5, 1.35, d)) }
  // The turf bends down a little before it breaks off.
  return h - .55 * ease(.9, 1, rimShare(isle, x, z))
}
