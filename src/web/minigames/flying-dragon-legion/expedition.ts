import { GENERALS } from './generals'
import { freeBattle, type FreeSetup, type LevelSpec } from './levels'
import { buildField, H, MAPS, W, type Field, type Point, type Theme } from './maps'
import type { Side, Text, TwistId } from './types'

export interface ExpeditionSetup {
  side: Side; seed: number; band: FreeSetup['band']; terrain: Theme | 'random'; lanes: 1 | 2 | 3
}
export interface Expedition extends ExpeditionSetup {
  round: number
  supply: 'none' | 'crystals' | 'orders' | 'scout'
}
export type ExpeditionLevel = LevelSpec & { general: string; grand: boolean }
export interface Route { name: Text; tip: Text; next: Expedition }
const t = (zh: string, en: string): Text => ({ zh, en })
const terrain = (n: number) => MAPS[n % MAPS.length].theme

function roll(seed: number, round: number, column: number) {
  let n = (seed ^ Math.imul(round, 0x9e3779b9) ^ Math.imul(column, 0xcafebabe)) >>> 0
  n = Math.imul(n ^ n >>> 16, 0x7feb352d)
  n = Math.imul(n ^ n >>> 15, 0x846ca68b)
  return (n ^ n >>> 16) >>> 0
}

export function startExpedition(setup: ExpeditionSetup): Expedition {
  return { ...setup, seed: setup.seed >>> 0, round: 1, supply: 'none' }
}

export function choices(run: Expedition): Route[] {
  const { round, seed } = run
  const n = roll(seed, round, 1)
  return [
    { name: t('驿道运晶', 'Crystal convoy'), tip: t('沿用路线数，下一战开局多 60 龙晶。', 'Keep the road count. Start the next battle with 60 more crystals.'),
      next: { ...run, round: round + 1, supply: 'crystals', terrain: terrain(n) } },
    { name: t('分军取道', 'Split column'), tip: t('改走另一条渡口，下一战多 1 战略点。', 'Change crossings. Gain one strategy point for the next battle.'),
      next: { ...run, round: round + 1, supply: 'orders', terrain: terrain(n + 4), lanes: run.lanes === 1 ? 2 : run.lanes === 2 ? 3 : 1 } },
    { name: t('斥候引路', 'Scout ahead'), tip: t('选择侧路，下一战避开恶劣天气。大规模会战仍有战场规则。', 'Flank to avoid bad weather next battle. Grand battles still have special rules.'),
      next: { ...run, round: round + 1, supply: 'scout', terrain: terrain(n + 8), lanes: run.lanes === 1 ? 3 : run.lanes === 2 ? 1 : 2 } },
  ]
}

export function advance(run: Expedition, choice: number): Expedition {
  const route = choices(run)[choice]
  if (!route) throw RangeError('Unknown route')
  return route.next
}

/** Check the actual square-metre ground mask. Walls cost time, but both armies can cross a gate
 * after blue has opened it. All lanes, not just the shortest road, must be reachable. */
export function auditField(field: Field) {
  const [a, b] = field.cores, origin = (p: Point) => Math.floor(p[1]) * W + Math.floor(p[0])
  const dist = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1])
  const cells = field.rock.slice(), seen = new Uint8Array(cells.length), queue = [origin(a)]
  for (const w of field.walls) if (w.kind === 'wall') {
    const lo = Math.max(0, Math.floor(Math.min(w.ay, w.by))), hi = Math.min(H - 1, Math.floor(Math.max(w.ay, w.by)))
    for (let y = lo; y <= hi; y++) cells[y * W + Math.floor(w.x)] = 1
  }
  seen[queue[0]] = 1
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k]
    for (const j of [i - W, i + W, i - 1, i + 1]) {
      if (j < 0 || j >= cells.length || Math.abs(j % W - i % W) > 1 || seen[j] || cells[j]) continue
      queue.push(j); seen[j] = 1
    }
  }
  const sites = field.slots.flat()
  const reachable = seen[origin(b)] && field.lanes.every(lane => lane.way.every(p => seen[origin(p)]))
  const available = sites.every((p, i) => seen[origin(p)] && Math.min(dist(p, a), dist(p, b)) >= 6
    && sites.slice(i + 1).every(q => dist(p, q) >= 4.5)
    && field.walls.every(w => Math.abs(w.x - p[0]) >= 3))
  const lengths = field.lanes.map(lane => {
    const route = [a, ...lane.way, b]
    return route.slice(1).reduce((d, p, i) => d + dist(route[i], p), 0)
  })
  const fair = field.slots[0].length === field.slots[1].length &&
    field.slots[0].every(([x, y], i) => field.slots[1][i][0] === W - x && field.slots[1][i][1] === y)
  if (!reachable || !available || !fair || !lengths.length || lengths.some(n => n < 69 || n > 94)) {
    throw Error('Invalid expedition field ' + field.map.id)
  }
  return lengths
}

export function expeditionLevel(run: Expedition): ExpeditionLevel {
  const { side, round, band, supply } = run
  const seed = roll(run.seed, round, 2)
  const theme = run.terrain === 'random' ? terrain(seed) : run.terrain
  const map = 'march-' + theme + '-' + run.lanes + '-' + seed
  const mirror = !!(seed & 1)
  auditField(buildField(map, mirror))
  const tier = round % 25 === 0 ? 3 : round % 10 === 0 ? 2 : round % 5 === 0 ? 1 : 0
  const events: TwistId[] = ['gale', 'frost', 'harvest', 'famine', 'starfall', 'bloodmoon']
  const twist = tier === 3 ? events[3 + roll(run.seed, round, 3) % 3]
    : round < 3 || supply === 'scout' || seed % 3 === 0 ? 'none' : events[roll(run.seed, round, 4) % events.length]
  const spec = freeBattle({ side, band, map, mirror, twist }, seed)
  const mine = spec.config.sides[side]
  if (supply === 'crystals') mine.gold += 60
  if (supply === 'orders') mine.points++
  const foe = GENERALS.filter(g => g.side !== side)[roll(run.seed, round, 5) % 5]
  const rank = [t('遭遇战', 'Encounter'), t('精锐军团', 'Elite legion'), t('名将对决', 'Marshal'), t('军团会战', 'Grand battle')][tier]
  const wit = Math.min(1, spec.wit + Math.min(.14, (round - 1) / 650) + tier * .08)
  const story = {
    none: t('军旗初展。攻下对岸核心，战后再选进军路线。', 'The banners rise. Take the far core to choose the next crossing.'),
    crystals: t('驿车已抵达营地，本战开局已计入 60 龙晶。', 'The convoy reached camp. The opening purse includes 60 extra crystals.'),
    orders: t('信使带来了增援军令，本战多 1 战略点。', 'A messenger brought fresh orders. This battle starts with one extra strategy point.'),
    scout: tier === 3 ? t('斥候找到了侧路，但两军集结已成定局，避不开会战的战场变化。', 'Scouts found a flank. Both armies are committed, so grand battle conditions remain in force.')
      : t('斥候绕开了险境，本战没有额外的天气变化。', 'Scouts found a safe approach. No extra weather effects this battle.'),
  }[supply]
  return { ...spec, wit, general: foe.id, grand: tier >= 2, index: round,
    name: t('远征 ' + round + ' · ' + rank.zh, 'March ' + round + ' · ' + rank.en), story }
}
