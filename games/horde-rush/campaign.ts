import { compose, Score, type Beat, type Chief, type Group, type LevelDef } from '../../src/web/minigames/horde-rush/levels'
import { buildMap, narrowest, type BattleMap, type Biome, type MapSpec, type Topology } from '../../src/web/minigames/horde-rush/maps'
import { Rng } from '../../src/web/minigames/horde-rush/rng'
import { BUILDS, MINES, WALLS, type BuildKind } from '../../src/web/minigames/horde-rush/tech'
import type { Text } from '../../src/web/minigames/horde-rush/types'
import { UNITS } from '../../src/web/minigames/horde-rush/units'
import { chapters, mission } from './story'
import { dispatchOrders, planOrders, type AttackOrder } from './orders'
export { chapters, missions, mission, type Chapter, type Mission } from './story'

const T = (zh: string, en: string): Text => ({ zh, en })
export const entrances = (shape: Topology) => shape === 'bridge' ? 1 : ['isles', 'ring', 'trident'].includes(shape) ? 3 : 2

const counters = {
  ogre: T('横扫会把前排击退。用墙拖住它，塔建在侧后方。', 'Its sweep knocks the front line back. Put a wall ahead of the towers.'),
  golem: T('石拳震地，熔岩封路。等它抬手再用冰霜雷打断。', 'Fists quake the ground and lava cuts off roads. Interrupt the windup with a frost mine.'),
  drake: T('飞龙越墙撒下火弹。让飞鹰升空，沿直线布置对空塔。', 'Firebombs fall in a line. Launch eagles and cover the direct route with anti-air towers.'),
  titan: T('践踏后会投出巨石，半血以下多投两块。分散建塔。', 'It stomps and throws boulders, two more below half health. Spread your towers out.'),
  overlord: T('火剑烧地，半血以下召来十一颗流星。英雄避开红圈。', 'Its blade sets the ground alight. Below half health it calls eleven meteors. Dodge the circles.'),
}
export type Champion = keyof typeof counters
const captains: Champion[] = ['ogre', 'golem', 'drake', 'titan', 'overlord']
function lead(groups: Group[], chief: Chief, at: number) {
  groups.push({ chief, kind: chief.kind, count: 1, gate: chief.gate, at, lane: 0, files: 1 })
  return groups.sort((a, b) => a.at - b.at)
}

// Each letter is a wave. A score fixes the rhythm of a mission independently of its size.
// Foot, swift, powder, raid, shield, siege, air, ward, grave, giant and cavalry.
const beats: Record<string, Beat> = { F: 'flood', S: 'swift', P: 'powder', R: 'raid', H: 'shield', E: 'siege', A: 'sky', W: 'ward', N: 'grave', G: 'giant', C: 'charge' }
type Plan = [Topology, number, string, number] // shape, entrances, score, strength adjustment
const plans: Plan[] = [
  ['twin',1,'FFSF',.8], ['bend',1,'FSFSF',.86], ['bridge',1,'FFPSFF',.9],
  ['fork',2,'FSFHSFH',.83], ['pass',2,'FFPFSHPP',1], ['twin',2,'FSHPFHPSF',.95],
  ['river',2,'FFSHPSHWF',.97], ['bend',2,'FSFRHRFSRC',1], ['zigzag',2,'SFPWHPWRFS',1.12],
  ['isles',2,'FSHAFSARPFC',1], ['fork',2,'FSRHWHPSRHG',.96], ['pass',2,'FSHGRPCEHFGH',1.05],
  ['ring',2,'FSACHPASWGA',1.04], ['flank',2,'SFPCFCHRCSF',.95], ['trident',3,'FFHSCPHWGSWH',.93],
  ['bend',2,'FSNHRNWSFPNR',1.11], ['isles',3,'FSRAPNHCASWGA',1], ['river',2,'FSACWPARHAGWSA',.98],
  ['twin',2,'FSHNRCEPHWEC',.82], ['zigzag',2,'FSRAGWECARSGH',1.08], ['trident',3,'FSAGHWCANHPRG',.93],
  ['pass',2,'FFHGRPGWEGHNGE',1.16], ['fork',2,'FSPACWSHENACPH',1.01], ['ring',3,'FSHGPWCEARHEGSC',.96],
  ['river',2,'FFPRCHANGECSPW',.84], ['flank',2,'SFACRNWGHRCAEC',1], ['isles',3,'FSPANCWGHNWRPAE',1.04],
  ['zigzag',2,'FSRAHPEACNGESPA',1.19], ['trident',3,'SFPHWCGANREHWGAC',.91], ['twin',2,'FSHCPANWERGHCEWNAF',.93],

  ['bridge',1,'FFSFP',.9], ['isles',1,'FSFFSS',.95], ['bend',2,'SFFHPFS',.96], ['ring',2,'FFSPSHPH',.95],
  ['pass',1,'FSHRFRCS',1.02], ['flank',2,'FSRHASFS',.91], ['trident',3,'FFSHWPSWF',.9], ['river',2,'FFPGRHEFH',1],
  ['zigzag',2,'FSWSCWCWF',1.15], ['ring',3,'FFPHANGSFH',.96], ['fork',2,'FSRNRHENPW',1], ['isles',2,'FSAHSGAWAC',1],
  ['bridge',1,'FSHGRHEPGE',1.14], ['river',2,'FSPRGNCHSNR',1.02], ['bend',2,'FSAPWCEAHPA',1.12], ['flank',2,'SFCRWNHCREHC',.99],
  ['pass',2,'FSRGPENGWREC',1.16], ['twin',2,'FFHAGSWGAHER',1.04], ['trident',3,'FSPWRNGCANPWE',1.04], ['ring',3,'FSHPRANCGWRENA',1.02],
]
const arsenal: BuildKind[] = ['arrow', 'barracks', 'flame', 'magic', 'warriors', 'balloons', 'workshop', 'university']
export function storyDef(id: number): LevelDef {
  const m = mission(id), chapter = chapters[m.chapter - 1], [topology, gates, score, force] = plans[id - 1]
  const boss = !!m.boss, n = score.length, c = m.chapter, at = boss ? n - 1 : -1
  const kind = captains[c - 1]
  const chief: Chief = { rank: 'major', kind, name: chapter.boss, hint: counters[kind], gate: (c - 1) % gates, power: [2.1, 1.3, 1.35, .68, .94][c - 1] }
  const gap = [49, 54, 56, 58, 60][c - 1], tier = Math.min(4, c)
  const rng = new Rng(id * 9461 + 512), waves: Group[][] = []
  for (let w = 0; w < n; w++) {
    const late = w / (n - 1), open = Math.min(gates, 1 + Math.floor(w / 2))
    const base = (c === 1 ? 56 + n * 5 : 105 + c * 18) + w * (42 + c * 9)
    const size = base * (1 + (force - 1) * Math.min(1, late * 3)) * (w === at ? .8 : w === n - 1 ? 1.12 : 1)
    const groups = compose(new Score(rng, open, gap, tier), beats[score[w]], size, false, tier, late, false)
    waves.push(w === at ? lead(groups, chief, 4) : groups)
  }
  return {
    id, title: m.title, tier, map: { topology, gates, biome: chapter.biome, seed: m.seed, mirror: id % 3 === 2 },
    waves, gap, prep: 30, gold: 335 + c * 36, callRate: 2,
    chief: w => w >= 0 && w === at ? chief : null,
    open: id <= 3 ? arsenal.slice(0, id + 1) : [...arsenal],
    walls: id <= 2 ? [] : ['wood'], mines: id <= 3 ? [] : ['blast'], studies: () => id >= 4,
    power: w => .85 + .04 * c + w * (.012 + c * .002), bite: () => 1,
    bounty: () => (1.2 - .06 * c) / force, waveGold: w => 30 + 6 * w,
  }
}

export interface EndlessOptions {
  /** Old saves retain their original wave generator. New games default to coordinated assaults. */
  rules?: 1 | 2
  seed: number
  difficulty: 'easy' | 'normal' | 'hard'
  gates?: 1 | 2 | 3
  biome?: Biome | 'random'
  topology?: Topology | 'random'
}
export const terrains: Topology[] = ['bend', 'twin', 'fork', 'pass', 'isles', 'zigzag', 'trident', 'flank', 'ring', 'river']
export const biomes: Biome[] = ['meadow', 'valley', 'desert', 'snow', 'volcano']

// Each road must actually reach the core, fit the biggest monster and have room for defenders.
export function defensible(map: BattleMap) {
  const { ground, roads, core } = map
  return roads.every(r => {
    if (r.n < 20 || Math.hypot(r.x[r.n - 1] - core.x, r.z[r.n - 1] - core.z) >= 6 || narrowest(map, r) < 4) return false
    let plots = 0
    for (let i = 4; i < r.n; i++) {
      if (ground.clearAt(r.x[i], r.z[i]) <= .3) return false
      if (i % 5 || i < 12 || i > r.n - 8) continue
      for (const sign of [-1, 1]) {
        const x = r.x[i] - sign * (r.z[i + 1] - r.z[i - 1]) * 4
        const z = r.z[i] + sign * (r.x[i + 1] - r.x[i - 1]) * 4
        if (ground.inside(x, z) && ground.clearAt(x, z) > 3) plots++
      }
    }
    return plots >= 2
  })
}
function chooseMap(options: EndlessOptions): MapSpec {
  const rng = new Rng(options.seed)
  const candidates = terrains.filter(t => entrances(t) >= (options.gates ?? 1))
  const topology = !options.topology || options.topology === 'random' ? rng.pick(candidates) : options.topology
  const biome = !options.biome || options.biome === 'random' ? rng.pick(biomes) : options.biome
  const gates = Math.min(entrances(topology), options.gates ?? rng.int(1, entrances(topology)))
  const spec: MapSpec = { topology, biome, gates, mirror: rng.next() < .5, seed: options.seed }
  for (let attempt = 0; attempt < 24; attempt++) {
    if (defensible(buildMap(spec))) return spec
    spec.seed = rng.int(1, 999999)
  }
  throw new Error('No route to the core')
}
const threats: Beat[] = ['flood','swift','powder','raid','shield','charge','ward','giant','sky','grave','siege']

type SiegeDef = LevelDef & { orders?: (wave: number) => AttackOrder[] }
export function upcomingOrders(def: SiegeDef, wave: number) {
  return def.orders?.(wave) ?? []
}
export function upcomingTactics(def: SiegeDef, wave: number): Text | undefined {
  const first = upcomingOrders(def, wave)[0]
  if (first) return { zh: first.name.zh + ' · ' + first.counter.zh, en: first.name.en + ' · ' + first.counter.en }
}
export function endlessChief(w: number, seed: number, gates: number): Chief | null {
  if (w < 0 || (w + 1) % 5) return null
  const major = (w + 1) % 10 === 0, round = Math.floor(w / 10)
  const kind = major ? round % 2 ? 'overlord' : 'titan' : round % 2 ? 'golem' : 'ogre'
  return {
    rank: major ? 'major' : 'mini', kind, name: UNITS[kind].name, hint: counters[kind],
    gate: (round + seed) % gates, power: major ? Math.min(1.55, .48 + round * .28) : kind === 'ogre' ? 2.4 : 1.25,
  }
}
export function endless(options: EndlessOptions): SiegeDef {
  const { seed } = options
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 999999) throw new RangeError('Invalid map seed')
  const map = chooseMap(options), gates = map.gates!, gap = 52
  const scale = { easy: .82, normal: 1, hard: 1.19 }[options.difficulty]
  const rank = (w: number) => Math.min(4, 1 + Math.floor(w / 8))
  const chief = (w: number) => endlessChief(w, seed, gates)
  const orders = options.rules === 1 ? undefined : (w: number) => planOrders(w + 1, seed, gates, chief(w)?.gate)
  // Three adjacent waves serve the UI and bot without retaining the history of an infinite run.
  const cache = new Map<number, Group[]>()
  function loop(w: number) {
    const hit = cache.get(w)
    if (hit) return hit
    const rng = new Rng(seed * 113 + Math.imul(w, 37337)), tier = rank(w), late = Math.min(1, w / 24)
    const open = Math.min(gates, 1 + Math.floor(w / 2)), s = new Score(rng, open, gap, tier)
    const boss = chief(w), major = boss?.rank === 'major'
    const beat = threats[rng.int(0, Math.min(threats.length - 1, 1 + w))]
    // Reserve enough ordinary infantry that a new mix of costly elites never reduces the headcount.
    // At high waves headcount grows logarithmically while individual strength keeps increasing.
    const target = Math.floor((140 + 44 * Math.min(w, 40) + 92 * Math.log2(1 + w / 10)) * scale)
    // Coordinated troops replace ordinary bodies inside the same headcount.
    const ordersNow = orders?.(w) ?? []
    const reserved = ordersNow.reduce((n, o) => n + o.blocks.reduce((sum, unit) => sum + unit[1], 0), 0)
    const budget = (target - reserved) * .91
    const groups = compose(s, beat, budget * (major ? .74 : 1), false, tier, late, false)
    if (major) s.mass('legion', budget / 14, 3, 18, { cover: 'shields', files: 10 }).mass('rider', budget / 35, 6, 16, { files: 5 })
    if (w >= 15) s.mass('acolyte', budget * .025, 13, 25, { cover: 'ward', files: 10 })
    dispatchOrders(groups, ordersNow)
    const missing = target - (boss ? 1 : 0) - groups.reduce((a, g) => a + g.count + (g.vehicle ? 1 : 0), 0)
    if (missing > 0) s.mass('grunt', missing, 18, 44)
    if (boss) lead(groups, boss, 2)
    else groups.sort((a, b) => a.at - b.at)
    if (cache.size >= 3) cache.delete(cache.keys().next().value!)
    cache.set(w, groups)
    return groups
  }
  return {
    id: 2000 + seed, tier: 2, map, title: T('无尽守城', 'Endless siege'), endless: true,
    waves: [], loop, chief, orders, gap, prep: 30, gold: 600, callRate: 2,
    power: w => (1 + w * .021 + Math.max(0, w - 24) ** 1.55 * .012) * scale,
    bounty: () => .94, waveGold: w => 30 + Math.min(w, 50) * 6,
    bite: w => .95 / (1 + .035 * Math.min(50, Math.max(0, w - 24))),
    open: [...BUILDS], walls: [...WALLS], mines: [...MINES], studies: () => true,
  }
}
