// The way through the stars: drawn from one seed, a few stops per column, and never two maps alike.
import { DOCTRINES } from '../../../src/web/minigames/star-claw/commander'
import { seeded, type Dice } from '../../../src/web/minigames/star-claw/dice'
import { LAYOUTS, MAPS } from '../../../src/web/minigames/star-claw/maps'
import { SKIES } from '../../../src/web/minigames/star-claw/sky'
import { t, type RaceId, type SkyId, type Text } from '../../../src/web/minigames/star-claw/types'
import { EVENTS, type EventKind } from './events'
import { ELITES } from './foes'

export type NodeKind = 'battle' | 'elite' | 'sky' | 'finale' | EventKind
export const FIGHTS: ReadonlySet<NodeKind> = new Set(['battle', 'elite', 'sky', 'finale'])
export interface Stop {
  id: string; col: number
  /** Where it lies: in columns from the left, and from 0 at the top to 1 at the bottom. */
  x: number; y: number
  kind: NodeKind; name: Text
  /** Where one can go from here, and a wormhole that skips a column. */
  to: string[]; leap?: string
  /** Every stop has a field of its own, for even a quiet one can turn into a battle. */
  foe: RaceId; doctrine: string; map: string; layout: number; sky?: SkyId; seed: number
  /** What waits there: id of an event or of a special formation. */
  what?: string
}
export interface Route { columns: number; stops: Stop[]; finale: RaceId }

const RACES: readonly RaceId[] = ['human', 'swarm', 'radiant', 'dark', 'meteor']
const NAMES: readonly Text[] = [
  ['锈湾', 'Rust Bay'], ['灰喉', 'Greythroat'], ['白鲸座七', 'White Whale VII'], ['断桅', 'Broken Mast'], ['盐镜', 'Salt Mirror'], ['半月礁', 'Halfmoon Reef'], ['长夜集', 'Longnight Market'], ['铜雀', 'Copper Finch'], ['寒泉', 'Coldwell'], ['回声谷', 'Echo Vale'],
  ['旧锚地', 'Old Anchorage'], ['琥珀海', 'Amber Sea'], ['第九浮标', 'Ninth Buoy'], ['风铃带', 'Chime Belt'], ['黑麦', 'Black Rye'], ['双子灯', 'Twin Lamps'], ['落羽', 'Fallen Feather'], ['石榴星', 'Pomegranate'], ['静海东', 'Quiet Sea East'], ['渡鸦站', 'Raven Station'],
  ['霜降', 'First Frost'], ['裂口', 'The Gash'], ['蓝砂', 'Blue Sand'], ['七号井', 'Shaft Seven'], ['迟到者', 'The Latecomer'], ['水手结', 'Sailor’s Knot'], ['空琴箱', 'Hollow Cello'], ['拾贝滩', 'Shell Beach'], ['赤道雪', 'Equator Snow'], ['老邮路', 'Old Mail Route'],
  ['钟摆', 'The Pendulum'], ['南窗', 'South Window'], ['无名塚', 'Nameless Cairn'], ['玻璃雨', 'Glass Rain'], ['狐火', 'Foxfire'], ['沉船湾', 'Wreck Cove'], ['雁阵', 'Wild Geese'], ['砧板', 'The Anvil'], ['晚钟', 'Evening Bell'], ['针叶', 'Pine Needle'],
  ['摆渡口', 'Ferry Landing'], ['鲸骨', 'Whalebone'], ['铁匠铺', 'The Smithy'], ['远雷', 'Far Thunder'], ['潮线', 'Tideline'], ['苔原灯', 'Tundra Light'], ['星屑田', 'Stardust Field'], ['归雁', 'Homing Goose'],
].map(([zh, en]) => t(zh, en))

const shuffle = <T,>(list: readonly T[], random: Dice) => { const all = [...list]; for (let k = all.length - 1; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [all[k], all[j]] = [all[j], all[k]] } return all }
/** Deals a pile from the top and shuffles it anew once it is empty. */
const pile = <T,>(list: readonly T[], random: Dice) => { let rest: T[] = []; return () => { if (!rest.length) rest = shuffle(list, random); return rest.pop()! } }

export function makeRoute(seed: number, columns: number, race: RaceId): Route {
  const random = seeded(seed * 53 + 11), pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]
  // Three peoples live along this route, and one of them waits at its end.
  const [finale, ...others] = shuffle(RACES.filter(id => id !== race), random), cast = [finale, finale, others[0], others[0], others[1], ...random() < .5 ? [race] : [others[2]]]
  const name = pile(NAMES, random), quiet = pile<EventKind>(['planet', 'repair', 'ruins', 'neutral', 'planet', 'ruins', 'neutral'], random), event = Object.fromEntries((['planet', 'repair', 'ruins', 'neutral'] as const).map(kind => [kind, pile(EVENTS.filter(e => e.kind === kind).map(e => e.id), random)])) as Record<EventKind, () => string>
  const elite = pile(ELITES.map(e => e.id), random), wonder = pile(SKIES.map(s => s.id), random), swing = random() * 6, bend = .55 + random() * .5
  const rows: Stop[][] = []
  for (let col = 0; col < columns; col++) {
    const last = col === columns - 1, before = rows[col - 1]?.length ?? 0
    let n = last ? 1 : col === 0 ? 2 + Number(random() < .5) : col === columns - 2 ? 2 + Number(random() < .4) : pick([2, 3, 3, 4])
    if (n === before && n > 2 && random() < .6) n--
    // The whole route winds like a river, and every stop lies a little off.
    const middle = .5 + .15 * Math.sin(swing + col * bend), gap = Math.min(.3, .84 / n), row: Stop[] = []
    for (let k = 0; k < n; k++) {
      const y = last ? .5 : Math.max(.09, Math.min(.91, middle + (k - (n - 1) / 2) * gap + (random() - .5) * gap * .42))
      row.push({ id: `${col}-${k}`, col, x: col + (last ? .1 : (random() - .5) * .5), y, kind: 'battle', name: name(), to: [], foe: finale, doctrine: 'even', map: pick(MAPS).id, layout: Math.floor(random() * LAYOUTS), seed: 1 + Math.floor(random() * 1e6) })
    }
    // Pushed back to the rim they may lie on top of each other.
    for (let k = 1; k < n; k++) row[k].y = Math.max(row[k].y, row[k - 1].y + Math.min(.2, .78 / n))
    const over = row[n - 1].y - .92
    if (over > 0) for (const stop of row) stop.y -= over
    rows.push(row)
  }
  // ---- lanes: both rows are walked from the top, so no two lanes ever cross and nobody is left out
  for (let col = 0; col < columns - 1; col++) {
    const from = rows[col], to = rows[col + 1]
    for (let i = 0, j = 0; ;) {
      from[i].to.push(to[j].id)
      if (i === from.length - 1 && j === to.length - 1) break
      if (i === from.length - 1) j++
      else if (j === to.length - 1) i++
      else { const lean = from[i + 1].y - to[j + 1].y, r = random(); if (Math.abs(lean) < .16 && r < .6) { i++; j++ } else if (r < .5 + lean) j++; else i++ }
    }
  }
  const leap = 2 + Math.floor(random() * (columns - 6)), rim = random() < .5
  { const from = rows[leap], to = rows[leap + 2], a = rim ? from[0] : from[from.length - 1], b = rim ? to[0] : to[to.length - 1]; a.leap = b.id }
  // ---- what lies where: never two quiet stops in a row, except the last chance to prepare before the end
  const stops = rows.flat(), byId = new Map(stops.map(o => [o.id, o])), parents = (stop: Stop) => stops.filter(o => o.to.includes(stop.id) || o.leap === stop.id)
  for (const row of rows) {
    const taken = new Set<NodeKind>(), foes = new Set<RaceId>(), { col } = row[0]
    for (const stop of row) {
      const above = parents(stop), calm = above.some(o => !FIGHTS.has(o.kind))
      if (col === columns - 1) stop.kind = 'finale'
      else if (col === columns - 2) { stop.kind = taken.has('repair') || random() < .45 ? quiet() : 'repair'; for (let k = 0; k < 8 && taken.has(stop.kind); k++) stop.kind = quiet() }
      else if (col > 0 && col < columns - 3 && !calm && random() < .52) { stop.kind = quiet(); for (let k = 0; k < 8 && taken.has(stop.kind); k++) stop.kind = quiet() }
      else if (col > 1 && !above.some(o => o.kind === 'elite') && !taken.has('elite') && random() < .4) stop.kind = 'elite'
      else if (col > 0 && !taken.has('sky') && random() < .3) stop.kind = 'sky'
      taken.add(stop.kind)
      stop.foe = pick(cast)
      for (let k = 0; k < 6 && foes.has(stop.foe); k++) stop.foe = pick(cast)
      if (FIGHTS.has(stop.kind)) foes.add(stop.foe)
      stop.doctrine = pick(DOCTRINES).id
      if (stop.kind === 'finale') { stop.foe = finale; stop.what = finale }
      else if (stop.kind === 'elite') stop.what = elite()
      else if (stop.kind === 'sky') stop.sky = wonder()
      else if (stop.kind === 'battle') { if (col && random() < .28) stop.sky = pick(SKIES).id }
      else stop.what = event[stop.kind]()
    }
  }
  // A journey without a single special formation would be a dull one.
  if (!stops.some(o => o.kind === 'elite')) { const spot = stops.find(o => o.kind === 'battle' && o.col > 1); if (spot) { spot.kind = 'elite'; spot.what = elite(); spot.sky = undefined } }
  for (const stop of stops) if (stop.leap && !byId.has(stop.leap)) delete stop.leap
  return { columns, stops, finale }
}
export const stopById = (route: Route, id: string | null) => route.stops.find(o => o.id === id)
/** Where one can go from here; the first column when the voyage has not begun. */
export const nextStops = (route: Route, at: string | null) => { const here = stopById(route, at); return here ? [...here.to, ...here.leap ? [here.leap] : []] : route.stops.filter(o => o.col === 0).map(o => o.id) }
/** Everything that can still be reached. */
export function ahead(route: Route, at: string | null): Set<string> { const seen = new Set<string>(), walk = (id: string) => { if (seen.has(id)) return; seen.add(id); nextStops(route, id).forEach(walk) }; nextStops(route, at).forEach(walk); return seen }
