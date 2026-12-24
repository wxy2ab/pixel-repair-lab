// Battlefields. Blue starts on the left, the red city is on the right behind its wall.
// Positions use navigation cells. BattleConfig.metresPerCell determines metric dimensions; building sites are part of the map and never move.
import type { Text } from './types'

export const W = 84, H = 46
export type Point = readonly [x: number, y: number]
export type Theme = 'meadow' | 'forest' | 'mountain' | 'autumn' | 'snow' | 'desert' | 'lava' | 'marsh' | 'city' | 'sea' | 'maple' | 'waste'
export type HillKind = 'hill' | 'wood' | 'lake' | 'bones' | 'oasis'
export interface MapDef {
  id: string
  name: Text
  note: Text
  theme: Theme
  cores: readonly [Point, Point]
  /** Roads from the blue core to the red core, each named and led through its bridges and gates. */
  lanes: readonly { name: Text; way: readonly Point[] }[]
  /** Building sites from the most useful to the least; a level uses the first few. */
  blue: readonly Point[]
  red: readonly Point[]
  walls?: readonly { points: readonly Point[]; gates: readonly Point[] }[]
  rivers?: readonly { points: readonly Point[]; width: number }[]
  bridges?: readonly { at: Point; length: number; width: number }[]
  /** Ground nobody can walk through. */
  hills?: readonly { at: Point; r: number; kind: HillKind }[]
}

const t = (zh: string, en: string) => ({ zh, en })
const NORTH = t('上路', 'North road'), MIDDLE = t('中路', 'Middle road'), SOUTH = t('下路', 'South road')

export const MAPS: readonly MapDef[] = [
  { id: 'meadow', name: t('晨露草原', 'Dewy meadow'), note: t('一条大道直通城门', 'One wide road to a single gate'), theme: 'meadow',
    cores: [[7, 23], [77, 23]],
    lanes: [{ name: MIDDLE, way: [[57, 23]] }],
    blue: [[17, 16], [17, 30], [24, 12], [24, 34], [11, 11], [11, 35], [24, 5.5], [24, 40.5], [17, 7], [17, 39]],
    red: [[64, 15], [64, 31], [70.5, 11], [70.5, 35], [70.5, 18], [70.5, 28], [64, 7.5], [64, 38.5], [76.5, 8], [76.5, 38]],
    walls: [{ points: [[57, -2], [57, 48]], gates: [[57, 23]] }],
    hills: [{ at: [39, 5], r: 4.5, kind: 'wood' }, { at: [41, 41], r: 4.5, kind: 'wood' }] },
  { id: 'bridges', name: t('双桥河谷', 'Twin bridges'), note: t('两处桥头，两座城门', 'Twin river crossings and two gates'), theme: 'forest',
    cores: [[7, 23], [77, 23]],
    lanes: [{ name: NORTH, way: [[40, 12], [58, 13]] }, { name: SOUTH, way: [[40, 34], [58, 33]] }],
    blue: [[17, 20], [17, 27], [24, 23], [11, 13], [11, 33], [19, 8], [19, 38], [27, 16], [27, 30], [27, 5]],
    red: [[65, 20], [65, 26], [71, 14], [71, 32], [65, 7], [65, 39], [71, 7.5], [71, 38.5], [77, 12], [77, 34]],
    walls: [{ points: [[58, -2], [58, 48]], gates: [[58, 13], [58, 33]] }],
    rivers: [{ points: [[42, -3], [39, 10], [41, 23], [38, 36], [41, 49]], width: 5 }],
    hills: [{ at: [34, 4], r: 3.9, kind: 'wood' }, { at: [48, 23], r: 5.6, kind: 'hill' }, { at: [31, 41], r: 4, kind: 'wood' }, { at: [50, 42], r: 3.9, kind: 'wood' }],
    bridges: [{ at: [39.5, 12], length: 8, width: 6 }, { at: [38.7, 34], length: 8, width: 6 }] },
  { id: 'pass', name: t('石门山隘', 'Stonegate pass'), note: t('山口狭窄，兵海撞在一处', 'A narrow pass where both armies collide'), theme: 'mountain',
    cores: [[7, 23], [77, 23]],
    lanes: [{ name: MIDDLE, way: [[41, 23], [59, 23]] }],
    blue: [[16, 15], [16, 31], [23, 17], [23, 29], [10, 9], [10, 37], [23, 9], [23, 37], [29.5, 14], [29.5, 32]],
    red: [[65.5, 16], [65.5, 30], [71.5, 12], [71.5, 34], [65.5, 9], [65.5, 37], [71.5, 5], [71.5, 41], [77.5, 13], [77.5, 33]],
    walls: [{ points: [[59, -2], [59, 48]], gates: [[59, 23]] }],
    hills: [{ at: [41, 4], r: 9.5, kind: 'hill' }, { at: [41, 42], r: 9.5, kind: 'hill' }, { at: [33, 1], r: 5, kind: 'hill' }, { at: [34, 45], r: 5, kind: 'hill' }, { at: [50, 2], r: 4.5, kind: 'hill' }] },
  { id: 'fork', name: t('三岔古道', 'Three-way road'), note: t('三条路，三座城门，处处要防', 'Three roads and three gates to watch'), theme: 'autumn',
    cores: [[7, 23], [77, 23]],
    lanes: [{ name: NORTH, way: [[40, 8], [59, 9]] }, { name: MIDDLE, way: [[40, 23], [59, 23]] }, { name: SOUTH, way: [[40, 38], [59, 37]] }],
    blue: [[17, 16], [17, 30], [24, 17], [24, 29], [11, 11], [11, 35], [18, 5.5], [18, 40.5], [29.5, 12.5], [29.5, 33.5]],
    red: [[65.5, 16], [65.5, 30], [71.5, 15], [71.5, 31], [71.5, 7], [71.5, 39], [77.5, 12], [77.5, 34], [65.5, 4], [65.5, 42]],
    walls: [{ points: [[59, -2], [59, 48]], gates: [[59, 9], [59, 23], [59, 37]] }],
    hills: [{ at: [41, 15.5], r: 4.6, kind: 'wood' }, { at: [41, 30.5], r: 4.6, kind: 'wood' }, { at: [48, 15.5], r: 3, kind: 'wood' }, { at: [48, 30.5], r: 3, kind: 'wood' }] },
  { id: 'lake', name: t('镜湖雪原', 'Mirror lake'), note: t('大军只能绕湖而行', 'Armies march around the frozen lake'), theme: 'snow',
    cores: [[7, 23], [77, 23]],
    lanes: [{ name: NORTH, way: [[40, 8], [58, 14]] }, { name: SOUTH, way: [[40, 38], [58, 32]] }],
    blue: [[17, 19], [17, 27], [24, 23], [11, 12], [11, 34], [18, 9], [18, 37], [25, 14], [25, 32], [18, 3.8]],
    red: [[64.5, 20], [64.5, 26], [71, 15], [71, 31], [64.5, 7], [64.5, 39], [71, 8], [71, 38], [77, 11], [77, 35]],
    walls: [{ points: [[58, -2], [58, 48]], gates: [[58, 14], [58, 32]] }],
    hills: [{ at: [40, 23], r: 9.4, kind: 'lake' }] },
  { id: 'oasis', name: t('绿洲商道', 'Oasis road'), note: t('城墙向外鼓出，城外有前哨', 'A bulging wall with an outpost outside'), theme: 'desert',
    cores: [[7, 23], [77, 23]],
    lanes: [{ name: NORTH, way: [[40, 12], [57.5, 12]] }, { name: SOUTH, way: [[40, 34], [57.5, 34]] }],
    blue: [[16, 17], [16, 29], [23, 20], [23, 26], [11, 10], [11, 36], [20, 8], [20, 38], [29, 15], [29, 31]],
    red: [[63.5, 20], [63.5, 26], [70, 13], [70, 33], [50, 23], [64, 6], [64, 40], [70, 6], [70, 40], [77, 13]],
    walls: [{ points: [[60, -2], [57, 9], [55, 23], [57, 37], [60, 48]], gates: [[57, 12], [57, 34]] }],
    hills: [{ at: [38, 23], r: 4.6, kind: 'oasis' }, { at: [36, 2], r: 4, kind: 'hill' }, { at: [37, 44], r: 4, kind: 'hill' }] },
  { id: 'lava', name: t('熔火裂谷', 'Magma rift'), note: t('三座窄桥跨过熔岩', 'Three narrow bridges over lava'), theme: 'lava',
    cores: [[7, 23], [77, 23]],
    lanes: [{ name: NORTH, way: [[41, 9], [59, 15]] }, { name: MIDDLE, way: [[41, 23], [59, 15]] }, { name: SOUTH, way: [[41, 37], [59, 31]] }],
    blue: [[17, 15], [17, 31], [24, 18], [24, 28], [10, 10], [10, 36], [18, 7], [18, 39], [30, 14.5], [30, 31.5]],
    red: [[65, 20.5], [65, 25.5], [71, 12], [71, 34], [65, 7], [65, 39], [71, 5.5], [71, 40.5], [77.5, 13], [77.5, 33]],
    walls: [{ points: [[59, -2], [59, 48]], gates: [[59, 15], [59, 31]] }],
    rivers: [{ points: [[39, -3], [42, 9], [40, 23], [43, 37], [40, 49]], width: 6 }],
    bridges: [{ at: [41.8, 9], length: 9, width: 4.4 }, { at: [40, 23], length: 9, width: 4.4 }, { at: [42.8, 37], length: 9, width: 4.4 }] },
  { id: 'marsh', name: t('雾沼栈道', 'Misty marsh'), note: t('两道水泽，栈道错开', 'Two swamps with staggered boardwalks'), theme: 'marsh',
    cores: [[7, 23], [77, 23]],
    lanes: [{ name: NORTH, way: [[34, 14], [47, 10], [60, 13]] }, { name: SOUTH, way: [[34, 32], [47, 36], [60, 33]] }],
    blue: [[16, 18], [16, 28], [22.5, 22.5], [11, 10], [11, 36], [19, 10], [19, 36], [25, 15.5], [25, 30.5], [19, 4]],
    red: [[66, 20], [66, 26], [72, 14], [72, 32], [66, 7], [66, 39], [72, 7], [72, 39], [78, 13], [78, 33]],
    walls: [{ points: [[60, -2], [60, 48]], gates: [[60, 13], [60, 33]] }],
    rivers: [{ points: [[33, -3], [35, 12], [33, 23], [35, 34], [33, 49]], width: 5 }, { points: [[48, -3], [46, 10], [49, 23], [46, 36], [48, 49]], width: 5 }],
    bridges: [{ at: [34.6, 14], length: 8, width: 6 }, { at: [34.7, 32], length: 8, width: 6 }, { at: [46, 10], length: 8, width: 6 }, { at: [46, 36], length: 8, width: 6 }] },
  { id: 'double', name: t('双重王城', 'Double city'), note: t('外城破了，还有内城', 'Behind the outer wall stands another'), theme: 'city',
    cores: [[7, 23], [78, 23]],
    lanes: [{ name: NORTH, way: [[49, 23], [65, 12]] }, { name: SOUTH, way: [[49, 23], [65, 34]] }],
    blue: [[16, 16], [16, 30], [23, 13], [23, 33], [10, 10], [10, 36], [23, 5.5], [23, 40.5], [30, 17], [30, 29]],
    red: [[70.5, 19], [70.5, 27], [57.5, 14], [57.5, 32], [76, 13], [76, 33], [57.5, 6], [57.5, 40], [71, 6.5], [71, 39.5]],
    walls: [{ points: [[49, -2], [49, 48]], gates: [[49, 23]] }, { points: [[65, -2], [65, 48]], gates: [[65, 12], [65, 34]] }] },
  { id: 'isles', name: t('沧海长桥', 'Long sea bridges'), note: t('海峡很宽，飞兵不受阻', 'A wide strait that fliers simply cross'), theme: 'sea',
    cores: [[7, 23], [77, 23]],
    lanes: [{ name: NORTH, way: [[42, 13], [59, 13]] }, { name: SOUTH, way: [[42, 33], [59, 33]] }],
    blue: [[16, 18], [16, 28], [23, 23], [11, 10], [11, 36], [18, 9], [18, 37], [25, 15], [25, 31], [25, 5]],
    red: [[65, 20], [65, 26], [71, 14], [71, 32], [65, 6.5], [65, 39.5], [71, 7], [71, 39], [77, 12], [77, 34]],
    walls: [{ points: [[59, -2], [59, 48]], gates: [[59, 13], [59, 33]] }],
    rivers: [{ points: [[41, -3], [43, 12], [41, 23], [43, 34], [41, 49]], width: 15 }],
    bridges: [{ at: [42.5, 13], length: 18, width: 5.6 }, { at: [42.5, 33], length: 18, width: 5.6 }] },
  { id: 'maple', name: t('枫林弯道', 'Maple bend'), note: t('山路曲折，两座核心一高一低', 'A winding road between a high and a low core'), theme: 'maple',
    cores: [[7, 13], [77, 33]],
    lanes: [{ name: MIDDLE, way: [[32, 35], [47, 12], [59, 23]] }],
    blue: [[16, 18], [16, 8], [23, 14], [9, 23], [22, 25], [14, 29], [22, 5.5], [9, 35], [28.5, 26], [16, 39]],
    red: [[69, 30], [69, 38], [65.5, 14], [76, 22], [70, 21], [64.5, 32], [77.5, 13], [64.5, 40], [71.5, 8], [64.5, 7]],
    walls: [{ points: [[59, -2], [59, 48]], gates: [[59, 23]] }],
    hills: [{ at: [34, 2], r: 5, kind: 'hill' }, { at: [33, 11], r: 5.5, kind: 'wood' }, { at: [33, 20], r: 4.6, kind: 'wood' }, { at: [47, 44], r: 5, kind: 'hill' },
      { at: [47, 35], r: 5.5, kind: 'wood' }, { at: [47, 26], r: 4.6, kind: 'wood' }] },
  { id: 'bones', name: t('龙骨荒原', 'Dragonbone waste'), note: t('巨龙遗骨把战场一分为二', 'A dragon skeleton splits the field in two'), theme: 'waste',
    cores: [[7, 23], [77, 23]],
    lanes: [{ name: NORTH, way: [[40, 9], [58, 12]] }, { name: SOUTH, way: [[40, 37], [58, 34]] }],
    blue: [[17, 19], [17, 27], [24, 16], [24, 30], [11, 11], [11, 35], [18, 9], [18, 37], [28.5, 23], [25, 6]],
    red: [[64.5, 19.5], [64.5, 26.5], [71, 13], [71, 33], [64.5, 6], [64.5, 40], [71, 6.5], [71, 39.5], [77, 12], [77, 34]],
    walls: [{ points: [[62, -2], [58, 12], [57, 23], [58, 34], [62, 48]], gates: [[58, 12], [58, 34]] }],
    hills: [{ at: [37, 23], r: 5, kind: 'bones' }, { at: [44, 23], r: 5, kind: 'bones' }, { at: [48, 2], r: 4, kind: 'hill' }, { at: [48, 44], r: 4, kind: 'hill' }] },
]
/** The campaign registry stays finite even after thousands of expeditions. An expedition id contains
 * everything needed to reconstruct its terrain, including when opened directly from a saved game. */
class Battlefields extends Map<string, MapDef> {
  override has(id: string) { return this.get(id) !== undefined }
  override get(id: string): MapDef | undefined {
    const fixed = super.get(id)
    if (fixed || !id.startsWith('march-')) return fixed
    const match = /^march-(\w+)-([123])-(\d{1,10})$/.exec(id)
    const source = MAPS.find(m => m.theme === match?.[1])
    if (!match || !source) return undefined
    let seed = Number(match[3]) >>> 0
    const roll = (count: number) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return Math.floor(count * seed / 4294967296)
    }
    const count = Number(match[2])
    const ys = count === 1 ? [20 + roll(7)] : count === 2 ? [9 + roll(6), 32 + roll(6)] : [7 + roll(4), 21 + roll(5), 36 + roll(4)]
    const names = count === 1 ? [MIDDLE] : count === 2 ? [NORTH, SOUTH] : [NORTH, MIDDLE, SOUTH]
    const river = 4 + roll(4) + (source.theme === 'sea' ? 5 : 0)
    const gateX = 56 + roll(3)
    const width = 5 + roll(3)
    const front = 19 + roll(3)
    const blue: Point[] = [[front, 16], [front, 30], [front + 1, 23], [14, 11], [14, 35],
      [front, 7], [front, 39], [8, 11], [8, 35], [14, 23]]
    const hills = ys.slice(1).map((y, i) => ({ at: [42, (ys[i] + y) / 2] as Point, r: Math.min(5.5, (y - ys[i] - width) / 2 - .5),
      kind: source.hills?.[0]?.kind ?? 'hill' as HillKind }))
    if (count === 1) for (const y of [7, 39]) hills.push({ at: [42, y], r: 5 + roll(3), kind: source.hills?.[0]?.kind ?? 'hill' })
    return {
      id, theme: source.theme, name: source.name, note: t(ys.length + ' 座渡桥，宽 ' + width + ' 格。', ys.length + (ys.length === 1 ? ' bridge' : ' bridges') + ', ' + width + ' cells wide.'),
      cores: [[7, 23], [77, 23]], blue, red: blue.map(([x, y]) => [W - x, y] as Point),
      lanes: ys.map((y, i) => ({ name: names[i], way: [[W - gateX, y], [42, y], [gateX, y]] })),
      walls: [{ points: [[gateX, -2], [gateX, 48]], gates: ys.map(y => [gateX, y]) }],
      rivers: [{ points: [[42, -3], [42, 49]], width: river }],
      bridges: ys.map(y => ({ at: [42, y], length: river + 4, width })), hills,
    } satisfies MapDef
  }
}
export const mapById = new Battlefields(MAPS.map(map => [map.id, map]))

export interface WallPiece { kind: 'wall' | 'gate'; x: number; y: number; ax: number; ay: number; bx: number; by: number; line: number }
export interface Field {
  map: MapDef
  cores: [Point, Point]
  slots: [Point[], Point[]]
  lanes: { name: Text; way: Point[] }[]
  walls: WallPiece[]
  rivers: { points: Point[]; width: number }[]
  bridges: { at: Point; length: number; width: number; angle: number }[]
  hills: { at: Point; r: number; kind: HillKind }[]
  /** One byte per square metre: 1 where nothing on foot can go. */
  rock: Uint8Array
}

export function distanceToLine(x: number, y: number, points: readonly Point[]) {
  let best = Infinity
  for (let i = 1; i < points.length; i++) best = Math.min(best, distanceToSegment(x, y, points[i - 1], points[i]))
  return best
}
export function distanceToSegment(x: number, y: number, a: Point, b: Point) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k)
}

export const GATE_HALF = 3.1
/** Cuts a wall line into pieces of about four metres and leaves room for its gates. */
function buildWall(line: { points: readonly Point[]; gates: readonly Point[] }, id: number): WallPiece[] {
  const pieces: WallPiece[] = []
  const lengths = line.points.slice(1).map((p, i) => Math.hypot(p[0] - line.points[i][0], p[1] - line.points[i][1]))
  const total = lengths.reduce((a, b) => a + b, 0)
  const at = (s: number): Point => {
    let i = 0
    while (i < lengths.length - 1 && s > lengths[i]) s -= lengths[i++]
    const a = line.points[i], b = line.points[i + 1], k = s / lengths[i]
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  }
  // Where each gate sits along the line.
  const stops = line.gates.map(gate => {
    let best = 0, gap = Infinity
    for (let s = 0; s <= total; s += .1) {
      const p = at(s), d = Math.hypot(p[0] - gate[0], p[1] - gate[1])
      if (d < gap) { gap = d; best = s }
    }
    return best
  }).sort((a, b) => a - b)
  const push = (kind: 'wall' | 'gate', from: number, to: number) => {
    const a = at(from), b = at(to)
    pieces.push({ kind, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, ax: a[0], ay: a[1], bx: b[0], by: b[1], line: id })
  }
  let from = 0
  for (const stop of [...stops, null]) {
    const end = stop === null ? total : stop - GATE_HALF
    const count = Math.max(1, Math.round((end - from) / 4.2))
    for (let i = 0; i < count; i++) push('wall', from + (end - from) * i / count, from + (end - from) * (i + 1) / count)
    if (stop === null) break
    push('gate', stop - GATE_HALF, stop + GATE_HALF)
    from = stop + GATE_HALF
  }
  return pieces
}

export function buildField(id: string, mirror = false, slots: readonly [number, number] = [10, 10]): Field {
  const map = mapById.get(id)
  if (!map) throw Error('Unknown map ' + id)
  const flip = (p: Point): Point => mirror ? [p[0], H - p[1]] : p
  const lanes = map.lanes.map(lane => ({ name: lane.name, way: lane.way.map(flip) }))
  // Roads stay listed from top to bottom, so a mirrored map swaps the two names as well.
  if (mirror) {
    const names = lanes.map(lane => lane.name)
    lanes.reverse().forEach((lane, i) => { lane.name = names[i] })
  }
  const rivers = (map.rivers ?? []).map(river => ({ width: river.width, points: river.points.map(flip) }))
  const bridges = (map.bridges ?? []).map(bridge => ({ ...bridge, at: flip(bridge.at), angle: 0 }))
  const hills = (map.hills ?? []).map(hill => ({ ...hill, at: flip(hill.at) }))
  const rock = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const cx = x + .5, cy = y + .5
    let hit = hills.some(hill => Math.hypot(cx - hill.at[0], cy - hill.at[1]) < hill.r)
    if (!hit && rivers.some(river => distanceToLine(cx, cy, river.points) < river.width / 2)) {
      hit = !bridges.some(b => Math.abs(cx - b.at[0]) <= b.length / 2 && Math.abs(cy - b.at[1]) <= b.width / 2)
    }
    if (hit) rock[y * W + x] = 1
  }
  return {
    map, lanes, rivers, bridges, hills, rock,
    cores: [flip(map.cores[0]), flip(map.cores[1])],
    slots: [map.blue.slice(0, slots[0]).map(flip), map.red.slice(0, slots[1]).map(flip)],
    walls: (map.walls ?? []).flatMap((line, i) => buildWall({ points: line.points.map(flip), gates: line.gates.map(flip) }, i)),
  }
}
