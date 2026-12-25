// The battlefields. Each of them is drawn with a few lines; `terrain.ts` makes land of them. No two battles look quite the
// same: every layout bends the lines a little, and draws which clearings hold a place and what stands there.
import { noiseField, seeded } from './dice'
import { H, halfOf, shape, trace, W, type Field, type Outline, type Point, type Rock, type Spot, type Theme } from './terrain'
import { t, type SiteKind, type Text } from './types'

export { BASE, distanceToSegment, H, halfOf, W, type Field, type Point, type Spot, type Theme } from './terrain'

/** A clearing where a place may stand. `kinds` are those that suit the spot. */
export interface Nook { at: Point; dear: 0 | 1 | 2; kinds: readonly SiteKind[]; always?: true }
export interface Plan {
  id: string; name: Text; tip: Text; theme: Theme
  /** How one side becomes the other: by half a turn, or as in a mirror. */
  twin: 'turn' | 'mirror'
  /** The whole map may be turned by up to this many degrees either way. */
  lean?: number
  core: Point
  /** The first half of each road, as far as the middle; roads that swap places under `twin` are drawn in full. */
  roads: readonly { way: readonly Point[]; lanes: number; whole?: true }[]
  trails: readonly (readonly Point[])[]; narrow: number
  nooks: readonly Nook[]
  /** How many of the clearings that are not a must get a place, at least and at most. */
  extra: readonly [number, number]
  rocks: readonly (readonly [x: number, y: number, r: number])[]
}

const HOME = 'ore', PLANS: readonly Plan[] = [
  { id: 'rift', name: t('星陨峡谷', 'Starfall Rift'), tip: t('两座基地隔着对角，峡谷斜穿战场', 'Bases in opposite corners, a slanting canyon between them'), theme: 'rift', twin: 'turn',
    core: [31, 101], roads: [{ way: [[31, 101], [58, 104], [80, 90], [98, 66]], lanes: 7 }], narrow: 6.4,
    nooks: [
      { at: [22, 59], dear: 0, kinds: [HOME], always: true }, { at: [81, 35], dear: 2, kinds: ['arsenal', 'wrecks', 'gate', 'skygun', 'aegis'], always: true },
      { at: [15, 24], dear: 1, kinds: ['nano', 'pulsar', 'well', 'drones'] }, { at: [50, 56], dear: 1, kinds: ['mercs', 'well', 'gate', 'salvage'] },
      { at: [46, 15], dear: 1, kinds: ['mercs', 'pulsar', 'nano', 'drones'] }, { at: [104, 10], dear: 1, kinds: ['well', 'pulsar', 'ore', 'mercs', 'salvage'] },
    ], extra: [3, 4],
    trails: [[[31, 101], [22, 59], [15, 24], [46, 15], [78, 11], [104, 10], [124, 22]], [[22, 59], [50, 56], [81, 35], [98, 48]], [[50, 56], [66, 82]], [[46, 15], [50, 56]], [[81, 35], [104, 10]]],
    rocks: [[92, 84, 1.7], [66, 96, 1.4], [84, 62, 1.5]] },
  { id: 'reef', name: t('晶簇群岛', 'Crystal Isles'), tip: t('两条大路绕着外圈，中间是一片碎岛', 'Two roads around the rim, a cluster of isles in the middle'), theme: 'reef', twin: 'turn',
    core: [31, 82], roads: [{ way: [[31, 82], [40, 50], [62, 25], [98, 17], [132, 19], [155, 32], [165, 50]], lanes: 4, whole: true }], narrow: 5.2,
    nooks: [
      { at: [98, 66], dear: 2, kinds: ['arsenal', 'wrecks', 'pulsar', 'skygun', 'aegis'], always: true }, { at: [70, 73], dear: 0, kinds: [HOME], always: true },
      { at: [80, 49], dear: 1, kinds: ['mercs', 'nano', 'gate', 'drones'] }, { at: [85, 92], dear: 1, kinds: ['pulsar', 'mercs', 'nano', 'salvage'] },
      { at: [14, 24], dear: 1, kinds: ['well', 'wrecks', 'gate', 'drones'] }, { at: [13, 121], dear: 0, kinds: ['well', 'ore', 'mercs', 'salvage'] },
    ], extra: [3, 4],
    trails: [[[31, 82], [70, 73], [98, 66]], [[70, 73], [80, 49], [111, 40], [126, 59]], [[80, 49], [98, 66]], [[80, 49], [62, 34]], [[31, 82], [14, 24], [48, 38]], [[31, 82], [13, 121], [46, 108]]],
    rocks: [[50, 44, 1.4], [112, 18, 1.6], [143, 27, 1.4]] },
  { id: 'dune', name: t('月牙盆地', 'Crescent Basin'), tip: t('大军沿弧形高地推进，盆地里全是资源点', 'Armies march along a curved ridge, places fill the basin'), theme: 'dune', twin: 'mirror', lean: 9,
    core: [31, 70], roads: [{ way: [[31, 70], [42, 43], [66, 26], [98, 21]], lanes: 6 }], narrow: 5.8,
    nooks: [
      { at: [98, 60], dear: 2, kinds: ['arsenal', 'wrecks', 'gate', 'skygun'], always: true }, { at: [69, 58], dear: 0, kinds: [HOME], always: true }, { at: [98, 90], dear: 2, kinds: ['pulsar', 'wrecks', 'arsenal', 'aegis'], always: true },
      { at: [71, 86], dear: 1, kinds: ['mercs', 'well', 'nano', 'drones'] }, { at: [70, 113], dear: 1, kinds: ['gate', 'pulsar', 'nano', 'salvage'] },
      { at: [24, 113], dear: 0, kinds: ['well', 'mercs', 'ore', 'salvage'] }, { at: [18, 24], dear: 1, kinds: ['mercs', 'gate', 'nano', 'drones'] }, { at: [98, 116], dear: 1, kinds: ['nano', 'well', 'ore'] },
    ], extra: [3, 4],
    trails: [[[31, 70], [69, 58], [98, 60]], [[69, 58], [71, 86], [98, 90]], [[31, 70], [71, 86], [70, 113], [98, 116]], [[31, 70], [24, 113], [70, 113]], [[31, 70], [18, 24], [46, 38]], [[98, 60], [98, 34]]],
    rocks: [[55, 36, 1.5], [82, 20, 1.6]] },
  { id: 'ice', name: t('极光冰原', 'Aurora Field'), tip: t('一整片开阔的冰原，两军拉开最宽的阵线对射', 'One vast sheet of ice with room for the widest front of all'), theme: 'ice', twin: 'turn', lean: 6,
    core: [30, 58], roads: [{ way: [[30, 58], [62, 57], [98, 66]], lanes: 8 }], narrow: 5.6,
    nooks: [
      { at: [98, 17], dear: 2, kinds: ['skygun', 'arsenal', 'aegis', 'wrecks'], always: true }, { at: [52, 106], dear: 0, kinds: [HOME], always: true },
      { at: [58, 18], dear: 1, kinds: ['pulsar', 'nano', 'drones', 'mercs'] }, { at: [74, 117], dear: 1, kinds: ['drones', 'gate', 'salvage', 'well'] },
      { at: [21, 19], dear: 1, kinds: ['well', 'mercs', 'salvage'] }, { at: [17, 107], dear: 0, kinds: ['well', 'salvage', 'ore', 'mercs'] },
    ], extra: [3, 4],
    trails: [[[30, 58], [17, 107], [52, 106], [74, 117], [98, 115]], [[30, 58], [21, 19], [58, 18], [98, 17]], [[52, 106], [62, 84]], [[58, 18], [70, 36]]],
    rocks: [[74, 50, 1.9], [82, 78, 1.6], [58, 68, 1.4]] },
  { id: 'grove', name: t('荧菇林海', 'Glowcap Grove'), tip: t('大路在巨菇之间拐了三道弯，小队可以抄近道', 'The road winds between giant mushrooms, raiders take the short cuts'), theme: 'grove', twin: 'turn',
    core: [31, 43], roads: [{ way: [[31, 43], [44, 78], [68, 101], [93, 92], [98, 66]], lanes: 5 }], narrow: 6,
    nooks: [
      { at: [71, 44], dear: 0, kinds: [HOME], always: true }, { at: [70, 67], dear: 2, kinds: ['wrecks', 'aegis', 'arsenal', 'skygun', 'gate'], always: true },
      { at: [70, 12], dear: 1, kinds: ['drones', 'nano', 'mercs', 'pulsar'] }, { at: [14, 88], dear: 0, kinds: ['well', 'salvage', 'mercs'] },
      { at: [30, 119], dear: 1, kinds: ['salvage', 'pulsar', 'drones', 'well'] }, { at: [104, 121], dear: 1, kinds: ['nano', 'mercs', 'gate', 'ore'] },
    ], extra: [3, 4],
    trails: [[[31, 43], [71, 44], [70, 67], [84, 78]], [[71, 44], [70, 12], [96, 12], [116, 26]], [[31, 43], [14, 88], [30, 119], [66, 120], [104, 121], [126, 113]], [[31, 43], [40, 14], [70, 12]]],
    rocks: [[56, 92, 1.4], [84, 100, 1.5]] },
  { id: 'port', name: t('断环空港', 'Broken Ring Port'), tip: t('两条廊道在中央大厅汇合，又各自分开', 'Two concourses meet in one great hall and part again'), theme: 'port', twin: 'turn',
    core: [30, 76], roads: [{ way: [[30, 76], [41, 43], [70, 29], [98, 53], [128, 46], [151, 38], [166, 56]], lanes: 4, whole: true }], narrow: 5,
    nooks: [
      { at: [68, 59], dear: 0, kinds: [HOME], always: true }, { at: [100, 14], dear: 2, kinds: ['skygun', 'wrecks', 'arsenal', 'gate', 'aegis'], always: true },
      { at: [14, 30], dear: 1, kinds: ['drones', 'well', 'mercs'] }, { at: [40, 13], dear: 1, kinds: ['pulsar', 'salvage', 'nano'] },
      { at: [18, 119], dear: 0, kinds: ['salvage', 'well', 'ore', 'mercs'] }, { at: [66, 116], dear: 1, kinds: ['nano', 'drones', 'mercs', 'pulsar'] },
    ], extra: [3, 4],
    trails: [[[30, 76], [68, 59], [88, 66]], [[30, 76], [14, 30], [40, 13], [70, 12], [100, 14], [122, 24]], [[30, 76], [18, 119], [66, 116], [96, 118]], [[40, 13], [58, 32]], [[66, 116], [64, 98]]],
    rocks: [[56, 38, 1.4], [98, 58, 1.7], [120, 44, 1.4]] },
]
export const MAPS = PLANS.map(({ id, name, tip, theme }) => ({ id, name, tip, theme }))
/** Layouts of each map; an odd one is the one before it upside down. */
export const LAYOUTS = 24
/** Metres between the middle of a place and the open field. */
const ASIDE = 9

export function outline(plan: Plan, layout: number): Outline {
  const seed = (layout >> 1) * 7919 + plan.id.length * 131 + plan.id.charCodeAt(0), random = seeded(seed), east = noiseField(seed + 1), south = noiseField(seed + 2)
  const mirror = plan.twin === 'mirror', twin = ([x, y]: Point): Point => [W - x, mirror ? y : H - y], spin = (random() * 2 - 1) * (plan.lean ?? 0) * Math.PI / 180, cos = Math.cos(spin), sin = Math.sin(spin)
  const up = ([x, y]: Point): Point => { const dx = x - W / 2, dy = (layout & 1 ? -1 : 1) * (y - H / 2); return [W / 2 + dx * cos - dy * sin, H / 2 + dx * sin + dy * cos] }
  const cores: [Point, Point] = [plan.core, twin(plan.core)], home = ([x, y]: Point) => Math.min(...cores.map(core => Math.hypot(core[0] - x, core[1] - y)))
  /** Moves a point by up to a few metres. Neighbours move together, and what happens on one side happens on the other. */
  const bend = (p: Point): Point => {
    const q = twin(p), wave = (field: typeof east, [x, y]: Point) => (field(x * .026, y * .026) - .5) * 13, calm = Math.max(0, Math.min(1, (home(p) - 14) / 26))
    const dx = (wave(east, p) - wave(east, q)) * .7, dy = (wave(south, p) + (mirror ? 1 : -1) * wave(south, q)) * .7
    return [p[0] + dx * calm, p[1] + dy * calm]
  }
  const both = (line: readonly Point[]) => { const one = line.map(bend); return [one, one.map(twin)] }
  const roads = plan.roads.flatMap(({ way, lanes, whole }) => { const [one, other] = both(way); return whole ? [{ way: one, lanes }, { way: other.reverse(), lanes }] : [{ way: [...one, ...other.reverse().slice(1)], lanes }] })

  // Clearings keep off the armies' roads, so nobody is caught between the front and a place.
  const tracks = roads.map(({ way, lanes }) => ({ line: trace(way, 2), room: halfOf(lanes) + ASIDE }))
  const beside = (p: Point): Point => {
    const [x, y] = tracks.reduce((at, { line, room }) => {
      const gap = (q: Point) => Math.hypot(q[0] - at[0], q[1] - at[1]), near = line.reduce((a, b) => gap(b) < gap(a) ? b : a), by = room / (gap(near) || 1)
      return by > 1 ? [near[0] + (at[0] - near[0]) * by, near[1] + (at[1] - near[1]) * by] : at
    }, p)
    // The half keeps it off the line between two cells, so its twin has just as far to go.
    return [Math.max(8.5, Math.min(W - 8.5, x)), Math.max(8.5, Math.min(H - 8.5, y))]
  }

  // ---- which clearings hold something, and what
  const shuffle = <T>(list: readonly T[]) => { const all = [...list]; for (let k = all.length - 1; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [all[k], all[j]] = [all[j], all[k]] } return all }
  const chosen = [...plan.nooks.filter(n => n.always), ...shuffle(plan.nooks.filter(n => !n.always)).slice(0, plan.extra[0] + Math.floor(random() * (plan.extra[1] - plan.extra[0] + 1)))]
  const used = new Set<SiteKind>(), draw = (kinds: readonly SiteKind[]) => { const all = shuffle(kinds), kind = all.find(k => !used.has(k)) ?? all[0]; used.add(kind); return kind }
  const spots: Spot[] = []
  for (const { at, dear, kinds } of chosen) {
    const p = beside(bend(at)), q = twin(p), kind = draw(kinds)
    spots.push({ kind, x: p[0], y: p[1], dear })
    // On a mirrored map the dearest ones lie halfway between the bases and may differ. Elsewhere each of them is closer to one base, and a better one next door would decide the battle.
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 6) spots.push({ kind: dear > 1 && mirror ? draw(kinds) : kind, x: q[0], y: q[1], dear })
  }
  const rocks = plan.rocks.flatMap(([x, y, r]): Rock[] => { const p = bend([x, y]), q = twin(p); return [{ x: p[0], y: p[1], r }, { x: q[0], y: q[1], r }] })
  const turned = <T extends { x: number; y: number }>(o: T): T => { const [x, y] = up([o.x, o.y]); return { ...o, x, y } }
  return { id: plan.id, theme: plan.theme, layout, seed, mirrored: mirror, narrow: plan.narrow, cores: [up(cores[0]), up(cores[1])], roads: roads.map(({ way, lanes }) => ({ way: way.map(up), lanes })),
    trails: plan.trails.flatMap(both).map(line => line.map(up)), spots: spots.map(turned).sort((a, b) => a.x - b.x || a.y - b.y), rocks: rocks.map(turned) }
}

/** The lines of one layout, for a sketch of it before anything is built. */
export const sketch = (id: string, layout: number) => outline(PLANS.find(p => p.id === id) ?? PLANS[0], layout % LAYOUTS)
const built = new Map<string, Field>()
export function buildField(id: string, layout = 0): Field {
  const plan = PLANS.find(p => p.id === id) ?? PLANS[0], key = plan.id + ':' + layout % LAYOUTS
  let field = built.get(key)
  if (!field) {
    // Their ways take a few megabytes each, so only the latest ones are kept.
    if (built.size > 7) built.delete(built.keys().next().value!)
    built.set(key, field = shape(outline(plan, layout % LAYOUTS)))
  }
  return field
}
