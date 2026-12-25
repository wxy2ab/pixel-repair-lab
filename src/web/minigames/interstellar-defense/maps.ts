// The battlefields: pieces of the broken ring. Each is drawn with a few lines; the terrain of Star Claw makes land of them.
// Large stretches of every road run along the open brink, so whoever is thrown the wrong way is gone for good.
import { LAYOUTS, outline, type Plan } from '../star-claw/maps'
import { H, shape, W, type Field } from '../star-claw/terrain'
import { t } from './types'

export { BASE, distanceToSegment, H, halfOf, W, type Field, type Point, type Spot, type Theme } from '../star-claw/terrain'
export { LAYOUTS }

const PLANS: readonly Plan[] = [
  { id: 'causeway', name: t('星门长堤', 'Star Gate Causeway'), tip: t('一条宽阔的长堤，两侧就是深空', 'One broad causeway with deep space on either side'), theme: 'port', twin: 'turn',
    core: [30, 72], roads: [{ way: [[30, 72], [62, 80], [84, 68], [98, 66]], lanes: 6 }], narrow: 5.4,
    nooks: [
      { at: [58, 112], dear: 0, kinds: ['ore'], always: true }, { at: [92, 18], dear: 2, kinds: ['skygun', 'arsenal', 'aegis', 'wrecks', 'gate'], always: true },
      { at: [24, 24], dear: 1, kinds: ['well', 'mercs', 'drones', 'salvage'] }, { at: [58, 28], dear: 1, kinds: ['pulsar', 'nano', 'gate', 'mercs'] },
      { at: [18, 116], dear: 0, kinds: ['salvage', 'well', 'ore'] }, { at: [92, 116], dear: 1, kinds: ['nano', 'drones', 'mercs', 'pulsar'] },
    ], extra: [3, 4],
    trails: [[[30, 72], [24, 24], [58, 28], [92, 18], [114, 16]], [[30, 72], [18, 116], [58, 112], [92, 116], [118, 118]], [[58, 28], [66, 52]], [[58, 112], [64, 92]]],
    rocks: [[74, 60, 1.6], [58, 88, 1.4], [88, 78, 1.3]] },
  { id: 'crater', name: t('双月陨坑', 'Twin Moon Crater'), tip: t('大军绕着陨坑两侧推进，坑底藏着最值钱的东西', 'Armies march around both sides of a crater; the best prize lies at the bottom'), theme: 'rift', twin: 'turn',
    core: [31, 66], roads: [{ way: [[31, 66], [44, 36], [70, 22], [98, 24], [128, 22], [152, 38], [165, 66]], lanes: 4, whole: true }], narrow: 5.6,
    nooks: [
      { at: [98, 66], dear: 2, kinds: ['wrecks', 'arsenal', 'skygun', 'aegis'], always: true }, { at: [68, 62], dear: 0, kinds: ['ore'], always: true },
      { at: [86, 84], dear: 1, kinds: ['mercs', 'nano', 'pulsar', 'salvage'] }, { at: [76, 46], dear: 1, kinds: ['gate', 'drones', 'well'] },
      { at: [13, 22], dear: 1, kinds: ['well', 'drones', 'mercs', 'salvage'] }, { at: [13, 112], dear: 0, kinds: ['salvage', 'well', 'ore'] },
    ], extra: [3, 4],
    trails: [[[31, 66], [68, 62], [98, 66]], [[68, 62], [86, 84], [98, 66]], [[68, 62], [76, 46], [88, 36]], [[31, 66], [13, 22], [44, 30]], [[31, 66], [13, 112], [46, 102]]],
    rocks: [[58, 30, 1.5], [112, 24, 1.5], [142, 32, 1.4]] },
  { id: 'glacier', name: t('霜脊冰川', 'Frostspine Glacier'), tip: t('冰川斜穿战场，阵线拉得最宽', 'A glacier slants across the field with room for the widest front'), theme: 'ice', twin: 'turn', lean: 5,
    core: [32, 100], roads: [{ way: [[32, 100], [62, 98], [78, 76], [98, 66]], lanes: 7 }], narrow: 6,
    nooks: [
      { at: [26, 58], dear: 0, kinds: ['ore'], always: true }, { at: [82, 30], dear: 2, kinds: ['skygun', 'aegis', 'arsenal', 'wrecks'], always: true },
      { at: [16, 20], dear: 1, kinds: ['nano', 'pulsar', 'drones'] }, { at: [54, 54], dear: 1, kinds: ['mercs', 'gate', 'salvage', 'well'] },
      { at: [50, 14], dear: 1, kinds: ['well', 'mercs', 'pulsar'] }, { at: [100, 11], dear: 1, kinds: ['drones', 'ore', 'nano', 'salvage'] },
    ], extra: [3, 4],
    trails: [[[32, 100], [26, 58], [16, 20], [50, 14], [80, 12], [100, 11], [122, 20]], [[26, 58], [54, 54], [82, 30], [100, 44]], [[54, 54], [64, 76]], [[50, 14], [54, 54]], [[82, 30], [100, 11]]],
    rocks: [[72, 92, 1.7], [88, 60, 1.5], [54, 108, 1.4]] },
  { id: 'anvil', name: t('熔砧高地', 'Anvil Heights'), tip: t('两军在弧形山脊上硬碰硬，盆地留给小队', 'The armies clash on a curved ridge while raiders roam the basin'), theme: 'dune', twin: 'mirror', lean: 8,
    core: [31, 60], roads: [{ way: [[31, 60], [46, 88], [70, 106], [98, 110]], lanes: 6 }], narrow: 5.8,
    nooks: [
      { at: [98, 72], dear: 2, kinds: ['arsenal', 'gate', 'wrecks', 'skygun'], always: true }, { at: [68, 72], dear: 0, kinds: ['ore'], always: true }, { at: [98, 40], dear: 2, kinds: ['pulsar', 'aegis', 'wrecks', 'arsenal'], always: true },
      { at: [70, 42], dear: 1, kinds: ['mercs', 'nano', 'well', 'drones'] }, { at: [68, 16], dear: 1, kinds: ['gate', 'salvage', 'pulsar'] },
      { at: [22, 18], dear: 0, kinds: ['well', 'mercs', 'salvage', 'ore'] }, { at: [18, 108], dear: 1, kinds: ['drones', 'nano', 'mercs'] }, { at: [98, 13], dear: 1, kinds: ['nano', 'ore', 'well'] },
    ], extra: [3, 4],
    trails: [[[31, 60], [68, 72], [98, 72]], [[68, 72], [70, 42], [98, 40]], [[31, 60], [70, 42], [68, 16], [98, 13]], [[31, 60], [22, 18], [68, 16]], [[31, 60], [18, 108], [48, 98]], [[98, 72], [98, 98]]],
    rocks: [[58, 96, 1.5], [84, 110, 1.6]] },
  { id: 'canopy', name: t('巨菇天桥', 'Canopy Bridges'), tip: t('大路在巨菇之间拐来拐去，弯道外侧就是深渊', 'The road winds between giant mushrooms, with an abyss outside every bend'), theme: 'grove', twin: 'turn',
    core: [31, 92], roads: [{ way: [[31, 92], [42, 58], [64, 34], [90, 44], [98, 66]], lanes: 5 }], narrow: 5.8,
    nooks: [
      { at: [70, 92], dear: 0, kinds: ['ore'], always: true }, { at: [70, 66], dear: 2, kinds: ['wrecks', 'aegis', 'skygun', 'arsenal', 'gate'], always: true },
      { at: [70, 120], dear: 1, kinds: ['drones', 'nano', 'mercs', 'pulsar'] }, { at: [14, 48], dear: 0, kinds: ['well', 'salvage', 'mercs'] },
      { at: [30, 14], dear: 1, kinds: ['salvage', 'pulsar', 'drones', 'well'] }, { at: [104, 12], dear: 1, kinds: ['nano', 'mercs', 'gate', 'ore'] },
    ], extra: [3, 4],
    trails: [[[31, 92], [70, 92], [70, 66], [86, 58]], [[70, 92], [70, 120], [96, 120], [116, 106]], [[31, 92], [14, 48], [30, 14], [66, 12], [104, 12], [126, 20]], [[31, 92], [40, 118], [70, 120]]],
    rocks: [[54, 42, 1.4], [82, 34, 1.5]] },
  { id: 'shards', name: t('碎环群岛', 'Shattered Ring'), tip: t('两条窄桥连着一串碎岛，一推就掉下去', 'Two narrow bridges between broken isles: one shove and somebody is over the edge'), theme: 'reef', twin: 'turn',
    core: [31, 54], roads: [{ way: [[31, 54], [46, 86], [72, 104], [100, 98], [126, 108], [150, 100], [165, 78]], lanes: 4, whole: true }], narrow: 5.2,
    nooks: [
      { at: [98, 66], dear: 2, kinds: ['arsenal', 'skygun', 'pulsar', 'wrecks', 'aegis'], always: true }, { at: [66, 66], dear: 0, kinds: ['ore'], always: true },
      { at: [82, 82], dear: 1, kinds: ['gate', 'mercs', 'nano', 'drones'] }, { at: [84, 46], dear: 1, kinds: ['pulsar', 'mercs', 'salvage', 'nano'] },
      { at: [14, 106], dear: 1, kinds: ['well', 'gate', 'drones', 'wrecks'] }, { at: [14, 14], dear: 0, kinds: ['well', 'ore', 'salvage', 'mercs'] },
    ], extra: [3, 4],
    trails: [[[31, 54], [66, 66], [98, 66]], [[66, 66], [82, 82], [112, 90]], [[66, 66], [84, 46], [98, 66]], [[31, 54], [14, 106], [46, 98]], [[31, 54], [14, 14], [48, 28]]],
    rocks: [[58, 96, 1.4], [112, 102, 1.4], [140, 104, 1.3]] },
]
export const MAPS = PLANS.map(({ id, name, tip, theme }) => ({ id, name, tip, theme }))

const planOf = (id: string) => PLANS.find(p => p.id === id) ?? PLANS[0]
/** The lines of one layout, for a sketch of it before anything is built. */
export const sketch = (id: string, layout: number) => outline(planOf(id), layout % LAYOUTS)
const built = new Map<string, Field>()
export function buildField(id: string, layout = 0): Field {
  const plan = planOf(id), key = plan.id + ':' + layout % LAYOUTS
  let field = built.get(key)
  if (!field) {
    // Their ways take a few megabytes each, so only the latest ones are kept.
    if (built.size > 7) built.delete(built.keys().next().value!)
    built.set(key, field = shape(outline(plan, layout % LAYOUTS)))
  }
  return field
}
const cliffs = new WeakMap<Field, Uint8Array>()
/** 1 where a wall of rock stops a flying body or a shot. The brink of the land is not one of them. */
export function wallsOf(field: Field): Uint8Array {
  let wall = cliffs.get(field)
  if (!wall) {
    cliffs.set(field, wall = new Uint8Array(W * H))
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (field.rock[y * W + x] && field.shore(x + .5, y + .5) <= -1.3) wall[y * W + x] = 1
  }
  return wall
}
