import type { Grade } from '../../src/web/minigames/horde-rush/grades'
import { armed, BAND, bandits, compose, crowd, foray, heft, raided, Score, siege, sturdy, swell, type Beat, type Chief, type Group, type LevelDef } from '../../src/web/minigames/horde-rush/levels'
import { buildMap, narrowest, type BattleMap, type Biome, type MapSpec, type Topology } from '../../src/web/minigames/horde-rush/maps'
import { Rng } from '../../src/web/minigames/horde-rush/rng'
import { COMMANDS } from '../../src/web/minigames/horde-rush/tactics'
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
// Foot, swift, pikes, powder, raid, shield, siege, air, ward, grave, giant and cavalry.
const beats: Record<string, Beat> = { F: 'flood', S: 'swift', K: 'pike', P: 'powder', R: 'raid', H: 'shield', E: 'siege', A: 'sky', W: 'ward', N: 'grave', G: 'giant', C: 'charge' }
type Plan = [Topology, number, string] // shape, entrances, score
const plans: Plan[] = [
  ['twin',1,'FFSF'], ['bend',1,'FSFSF'], ['bridge',1,'FFPSFF'],
  ['fork',2,'FSKHSFH'], ['pass',2,'FFPFSHPP'], ['twin',2,'FSHPFHPSF'],
  ['river',2,'FFSHKSHWF'], ['bend',2,'FSFRHKFSRC'], ['zigzag',2,'SFPWKPWRFS'],
  ['isles',2,'FSHAKSARPKC'], ['fork',2,'FSRKWHPSRHG'], ['pass',2,'FSHGRKCEHFGH'],
  ['ring',2,'FSACKPASWGA'], ['flank',2,'SFPCKCHRCSK'], ['trident',3,'FFHSCKHWGSWH'],
  ['bend',2,'FSNKRNWSFPNR'], ['isles',3,'FSRAKNHCASWGA'], ['river',2,'FSACWKARHAGWSA'],
  ['twin',2,'FSKNRCEPKWEC'], ['zigzag',2,'FSRAGKECARSGK'], ['trident',3,'FSAGKWCANHKRG'],
  ['pass',2,'FKHGRPGKEGHNGE'], ['fork',2,'FSKACWSHENACKH'], ['ring',3,'FSKGPWCEAKHEGSC'],
  ['river',2,'FKPRCHANGECSKW'], ['flank',2,'SKACRNWGHKCAEC'], ['isles',3,'FSKANCWGHNWKPAE'],
  ['zigzag',2,'FSRAKPEACNGESKA'], ['trident',3,'SKPHWCGANKEHWGAC'], ['twin',2,'FSKCPANWERKHCEWNAF'],

  ['bridge',1,'FFSFP'], ['isles',1,'FSFFSS'], ['bend',2,'SFFHPFS'], ['ring',2,'FFSPSHPH'],
  ['pass',1,'FSHRKRCS'], ['flank',2,'FSRKASFS'], ['trident',3,'FFSKWPSWF'], ['river',2,'FFPGRKEFH'],
  ['zigzag',2,'FSWKCWCWF'], ['ring',3,'FFKHANGSFK'], ['fork',2,'FSRNKHENPW'], ['isles',2,'FSAKSGAWAC'],
  ['bridge',1,'FKHGRKEPGE'], ['river',2,'FSPKGNCKSNR'], ['bend',2,'FSAKWCEAKPA'], ['flank',2,'SKCRWNKCREHC'],
  ['pass',2,'FKRGPENGKREC'], ['twin',2,'FKHAGSWGAKER'], ['trident',3,'FKPWRNGCANKWE'], ['ring',3,'FSKPRANCGKRENA'],
]
/** The horde of each mission as a multiple of what its chapter says. Found by scripts/tune-horde-rush.mjs. */
export const STRENGTH = [
  2.89, 4, 4, 4, 4, 3.2, 3.35, 5.87, 4.88, 4.14,
  4.94, 4.1, 1.69, 2.7, 3.69, 2.3, 1.69, 2.06, 1.72, 2.43,
  1.71, 2.37, 2.77, 1.08, 1.46, 1.81, 1.5, 1.75, 1.66, 2.39,
  3.21, 4, 4, 4, 5.7, 4.12, 3.26, 3.61, 5.23, 2.15,
  3.57, 2.23, 2.8, 3.74, 2.17, 2.12, 3.01, 1.87, 1.83, 1.67,
]
/** How much of that comes as more heads. Beyond this they would only queue up before the gates, so whatever is left makes every single runner stronger. From the same script. */
export const ROOM = [
  4, 3.76, 3.23, 4, 2.46, 4, 4, 3.28, 1.57, 1.94,
  3.77, 3.43, 1.44, 4, 4, 1.38, 4, 1.9, 4, 1.55,
  4, 2.34, 2.24, 4, 4, 4, 1.19, 1.05, 4, 1.66,
  2.78, 3.25, 2.62, 2.9, 2.47, 3.26, 4, 3.73, 1.53, 4,
  2.49, 4, 2.26, 4, 1.02, 4, 2.85, 4, 1.73, 1.4,
]
/** The horde on the two harder difficulties, as a multiple of the ordinary one. From the same script too. */
export const HARD = [
  1.8, 2.2, 1.38, 1.7, 1.12, 1.25, 1.1, 1.1, 1.08, 1.05,
  1.09, 1.12, 1.18, 1.1, 1.04, 1.29, 1.23, 1.23, 1.07, 1.09,
  1.07, 1.02, 1.02, 1.14, 1.1, 1.09, 1.19, 1.15, 1.09, 1.06,
  1.75, 2, 1.5, 1.08, 1.08, 1.09, 1.08, 1.19, 1.03, 1.11,
  1.06, 1.05, 1.02, 1.05, 1.02, 1.06, 1.03, 1.06, 1.15, 1.09,
]
export const EXTREME = [
  2, 2.65, 1.5, 1.9, 1.2, 1.42, 1.21, 1.2, 1.17, 1.13,
  1.17, 1.19, 1.42, 1.31, 1.22, 1.5, 1.42, 1.41, 1.23, 1.25,
  1.22, 1.14, 1.14, 1.29, 1.19, 1.17, 1.28, 1.23, 1.17, 1.12,
  2.05, 2.4, 1.6, 1.32, 1.19, 1.18, 1.16, 1.27, 1.24, 1.31,
  1.23, 1.21, 1.1, 1.2, 1.15, 1.2, 1.11, 1.14, 1.23, 1.16,
]
/** How much stronger the lord of a chapter is on them. */
const PROUD = [1, 1.15, 1.3]
const arsenal: BuildKind[] = ['arrow', 'barracks', 'flame', 'magic', 'warriors', 'balloons', 'workshop', 'university']
/** `times` and `room` are for the tuning script, which tries other hordes. */
export function storyDef(id: number, grade: Grade = 0, times = 1, room?: number): LevelDef {
  const m = mission(id), chapter = chapters[m.chapter - 1], [topology, gates, score] = plans[id - 1], usual = STRENGTH[id - 1], wide = ROOM[id - 1]
  const more = [1, HARD[id - 1], EXTREME[id - 1]][grade], force = usual * more * times, heads = Math.min(force, room ?? (grade ? Math.min(usual, wide) * crowd(more) : wide))
  const tough = sturdy(grade, [force, heads], [usual, wide]), boss = !!m.boss, n = score.length, c = m.chapter, at = boss ? n - 1 : -1
  const kind = captains[c - 1]
  // Runners grow stronger where the roads take no more of them. There is only one chief, so nothing of that is for him.
  const chief: Chief = { rank: 'major', kind, name: chapter.boss, hint: counters[kind], gate: (c - 1) % gates, power: [2.1, 1.3, 1.35, .68, .94][c - 1] * PROUD[grade] / tough(1) }
  const gap = [49, 54, 56, 58, 60][c - 1], tier = Math.min(4, c)
  const rng = new Rng(id * 9461 + 512), waves: Group[][] = [], bands = bandits(id * 6263 + 77, tier, gap), raids: Group[][] = []
  for (let w = 0; w < n; w++) {
    const late = w / (n - 1), open = Math.min(gates, 1 + Math.floor(w / 2))
    const base = (c === 1 ? 56 + n * 5 : 105 + c * 18) + w * (42 + c * 9)
    const size = base * swell(heads, late), beat = beats[score[w]]
    const groups = compose(new Score(rng, open, gap, tier, id > 3 ? armed(tier, late) : 0), beat, size * (w === at ? .8 : w === n - 1 ? 1.12 : 1) * heft(beat, late), false, tier, late, false)
    waves.push(w === at ? lead(groups, chief, 4) : groups)
    raids.push(id > 4 && w < n - 1 && raided(tier, w, grade) ? bands(w, size * BAND[tier] * .6, !raided(tier, w)) : [])
  }
  return {
    id, grade, title: m.title, tier, map: { topology, gates, biome: chapter.biome, seed: m.seed, mirror: id % 3 === 2 },
    waves, raid: w => raids[w] ?? [], gap, prep: 30, gold: 335 + c * 36, callRate: 2,
    chief: w => w >= 0 && w === at ? chief : null,
    // The commands come one at a time, on the first three missions.
    commands: COMMANDS.slice(0, id),
    open: id <= 3 ? arsenal.slice(0, id + 1) : [...arsenal],
    walls: id <= 2 ? [] : ['wood'], mines: id <= 3 ? [] : ['blast'], studies: r => id >= 4 && (c > 2 || r.unlocks !== 'tent'),
    // The same people march all the way: what the troops have learnt in one chapter they still know in the next.
    stances: c > 2 ? ['flank', 'ambush'] : c > 1 ? ['flank'] : [],
    power: w => (.85 + .04 * c + w * (.014 + c * .005)) * tough(Math.min(1, Math.max(0, w / (n - 1)))), bite: () => 1,
    // A bigger horde pays less a head, so that every wave is worth the same whatever its size.
    bounty: w => { const k = Math.min(n - 1, Math.max(0, w)), late = k / (n - 1); return (1.2 - .06 * c) / swell(heads, late) / heft(beats[score[k]], late) }, waveGold: w => 30 + 6 * w,
  }
}

export interface EndlessOptions {
  /** Old saves retain their original wave generator: the first without coordinated assaults, the second without pikes and raids and with a horde that hardly outgrew its towers. */
  rules?: 1 | 2 | 3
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
const threats: Beat[] = ['flood','swift','pike','powder','raid','shield','charge','ward','giant','sky','grave','siege']

/** How the horde outgrows the defence, for `siege`. On easy a good player still sees the hundredth wave, on normal the core seldom lasts beyond the sixtieth. */
const GROWTH: Record<EndlessOptions['difficulty'], [stout: number, climb: number]> = { easy: [1.4, 1.015], normal: [2.5, 1.045], hard: [3.2, 1.055] }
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
  const { rules = 3 } = options, [much, climb] = GROWTH[options.difficulty], growth = (w: number) => rules < 3 ? 1 : siege(w, much, climb)
  // He comes alone against the whole defence, so he gets only a part of what keeps the towers busy. With all of it no boss would fall after the twentieth wave, with none of it he would be no danger.
  const chief = (w: number) => { const c = endlessChief(w, seed, gates); return c && rules === 3 ? { ...c, power: c.power / siege(w, much, 1) ** .3 } : c }
  const deck = rules < 3 ? threats.filter(b => b !== 'pike') : threats
  const orders = rules === 1 ? undefined : (w: number) => planOrders(w + 1, seed, gates, chief(w)?.gate)
  // Three adjacent waves serve the UI and bot without retaining the history of an infinite run.
  const cache = new Map<number, Group[]>()
  function loop(w: number) {
    const hit = cache.get(w)
    if (hit) return hit
    const rng = new Rng(seed * 113 + Math.imul(w, 37337)), tier = rank(w), late = Math.min(1, w / 24)
    const open = Math.min(gates, 1 + Math.floor(w / 2)), s = new Score(rng, open, gap, tier, rules < 3 ? 0 : armed(tier, late))
    const boss = chief(w), major = boss?.rank === 'major'
    const beat = deck[rng.int(0, Math.min(deck.length - 1, 1 + w))]
    // Reserve enough ordinary infantry that a new mix of costly elites never reduces the headcount.
    // At high waves headcount grows logarithmically while individual strength keeps increasing.
    const target = Math.floor((140 + 44 * Math.min(w, 40) + 92 * Math.log2(1 + w / 10)) * scale)
    // Coordinated troops replace ordinary bodies inside the same headcount.
    const ordersNow = orders?.(w) ?? []
    const reserved = ordersNow.reduce((n, o) => n + o.blocks.reduce((sum, unit) => sum + unit[1], 0), 0)
    const budget = (target - reserved) * .91
    const groups = compose(s, beat, budget * (major ? .74 : 1) * (rules < 3 ? 1 : heft(beat, late)), false, tier, late, false)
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
  const raid = (w: number) => { const tier = rank(w); return raided(tier, w) && !chief(w) ? foray(new Rng(seed * 331 + Math.imul(w, 50993)), (150 + 46 * Math.min(w, 40)) * scale * BAND[tier], tier, gap) : [] }
  return {
    id: 2000 + seed, tier: 2, map, title: T('无尽守城', 'Endless siege'), endless: true,
    waves: [], loop, chief, orders, ...(rules < 3 ? {} : { raid }), gap, prep: 30, gold: 600, callRate: 2,
    power: w => (1 + w * .021 + Math.max(0, w - 24) ** 1.55 * .012) * scale * growth(w),
    bounty: () => .94, waveGold: w => 30 + Math.min(w, 50) * 6,
    bite: w => .95 / (1 + .035 * Math.min(50, Math.max(0, w - 24))),
    open: [...BUILDS], walls: [...WALLS], mines: [...MINES], studies: () => true,
  }
}
