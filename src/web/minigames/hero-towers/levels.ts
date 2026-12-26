import { CHAPTER_SIZE, CHAPTERS, chapterIndex, chapterLevel } from './chapters'
import { bossPlanFor, type BossPlan } from './bosses'
import { reinforceBattle, SPECIALISTS } from './reinforcements'
import { ENEMIES, ENEMY_UNLOCK } from './enemies'
import { addCampaignHordes, HORDE_COMMANDERS } from './hordeWaves'
import { buildMap, pathLength, seeded, TEMPLATE_COUNT, TEMPLATE_PATHS } from './maps'
import { CAMPAIGN_ROUTES } from './routeAtlas'
import type { SceneStyle, Site } from './scenery'
import { SITE_BY_KEY } from './sites'
import { paceWaves } from './pacing'
import { isRival } from './rivals'
import { isTrick } from './tricks'
import { armiesOf, marshalRivals, RIVAL_START } from './rivalWaves'
import { ACT_START, actsOf, endow, levy, muster, NEXT_TO, provision } from './acts'
import { armyOf, bossHealth, climb, FIRST_MASS, lastStand, MASS, vigorOf } from './strength'
import { isTiny, roleOf, THREAT, type Role } from './threat'
import { TOWER_ORDER } from './towers'
import { WONDERS } from './wonders'
import { tx, type CastleStyle, type Difficulty, type LevelDef, type MapDef, type MapEvent, type SpawnGroup, type Text, type TowerKind,
  type WaveDef } from './types'

export const LEVEL_COUNT = CHAPTERS.length * CHAPTER_SIZE
export { isTiny, roleOf, THREAT, type Role }
/** Which enemies each faction likes to field; chapters pick a faction. */
export const FACTIONS: Record<string, Record<string, number>> = {
  goblin: { grunt: 3, rat: 3, wolf: 2, orc: 3, boarrider: 3, crossbow: 2, medic: 1, drummer: 2, bat: 1, knight: 1, shaman: 1, crow: 1, pikeling: 4 },
  beast: { wolf: 3, spider: 3, bat: 2, rat: 2, crow: 2, orc: 2, shaman: 2, troll: 2, boarrider: 1, medic: 1, drummer: 1, gremlin: 1, pikeling: 2, mosshulk: 3 },
  highland: { wolf: 2, orc: 2, troll: 2, knight: 2, crossbow: 3, hurler: 2, aegis: 1, drummer: 2, golem: 1, crow: 2, rat: 1, gargoyle: 1, medic: 1, pikeling: 2, legionary: 3, mosshulk: 1 },
  desert: { scarab: 3, skeleton: 2, spider: 2, wolf: 2, knight: 1, gargoyle: 1, wraith: 1, crossbow: 2, medic: 1, mudling: 1, summoner: 1, boarrider: 1, terracotta: 4, pikeling: 1 },
  rebels: { rat: 3, grunt: 2, knight: 3, crossbow: 3, medic: 2, aegis: 2, drummer: 2, boarrider: 1, orc: 1, bat: 1, crow: 1, legionary: 5, pikeling: 1, bloodlord: 1 },
  swamp: { spider: 3, shaman: 3, troll: 2, bat: 2, rat: 2, mudling: 3, medic: 2, wraith: 1, summoner: 1, crow: 1, gremlin: 1, mosshulk: 3, pikeling: 2 },
  frost: { wolf: 3, crow: 2, golem: 2, wraith: 2, knight: 2, troll: 2, gargoyle: 2, hurler: 2, medic: 1, drummer: 1, rat: 1, legionary: 3, bloodlord: 1 },
  sea: { rat: 3, crow: 2, grunt: 2, skeleton: 2, crossbow: 3, orc: 2, boarrider: 1, gargoyle: 1, medic: 2, drummer: 2, hurler: 1, scarab: 1, legionary: 2, pikeling: 2 },
  underground: { scarab: 3, gremlin: 2, spider: 3, golem: 2, bat: 2, hurler: 2, aegis: 1, summoner: 1, mudling: 1, rat: 1, terracotta: 3, mosshulk: 1 },
  forge: { gremlin: 3, grunt: 2, mudling: 3, troll: 2, golem: 2, knight: 2, hurler: 3, crossbow: 2, aegis: 2, wyvern: 1, drummer: 2, legionary: 3, pikeling: 1 },
  fey: { gremlin: 3, wraith: 2, warlock: 2, summoner: 2, shaman: 2, spider: 2, bat: 2, crow: 2, aegis: 1, medic: 1, terracotta: 2, mosshulk: 2, bloodlord: 2 },
  dragon: { wyvern: 3, gargoyle: 2, crow: 2, troll: 2, knight: 2, golem: 1, hurler: 2, aegis: 2, drummer: 1, gremlin: 2, legionary: 4, bloodlord: 1 },
  demon: { gremlin: 3, crow: 2, wraith: 3, warlock: 3, skeleton: 2, summoner: 3, aegis: 2, wyvern: 2, golem: 1, troll: 1, bloodlord: 3, terracotta: 3, legionary: 1 },
}
const TOWER_UNLOCK: Record<TowerKind, number> = {
  archer: 1, barracks: 1, mage: 1, cannon: 1, binding: 2, bomb: 3, lightning: 4, ballista: 5, fire: 6, quake: 7,
  elves: 8, cavalry: 9, necro: 10, elemental: 11, rocket: 12, balloon: 13, ratnest: 14, outriders: 15, sentinel: 99, watchtower: 99,
}
export const towerUnlockLevel = (kind: TowerKind) => TOWER_UNLOCK[kind]
/** Levels past 60 keep growing, at half the pace, so the last regions stay winnable. */
const effective = (n: number) => (n <= 60 ? n : 60 + (n - 60) * .5)
/** Each unit grows tougher slowly; most of a later level's strength comes from numbers instead. */
export const hpMultiplier = (n: number) => 1 + .021 * (effective(n) - 1)
export function waveCount(n: number) {
  if (n <= 3) return 6
  if (n <= 6) return 8
  if (n <= 10) return 10
  if (n <= 20) return Math.min(12, 10 + Math.floor((n - 11) / 3))
  if (n <= 30) return Math.min(14, 12 + Math.floor((n - 21) / 4))
  if (n <= 40) return Math.min(16, 14 + Math.floor((n - 31) / 4))
  if (n <= 50) return Math.min(18, 15 + Math.floor((n - 41) / 3))
  return Math.min(20, 17 + Math.floor((n - 51) / 3))
}
/** Final bosses start gentle in the first region and reach full strength later. */
export function bossHealthScale(n: number, tier: 1 | 2 | 3) {
  if (tier === 3) return n <= 10 ? .35 + .065 * (n - 1) : 1
  if (tier === 2) return n <= 10 ? .65 + .035 * (n - 1) : 1
  return n <= 10 ? .7 + .03 * (n - 1) : 1
}

export const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard', 'expert']
/** Enemy health, numbers and damage, starting gold, lives, bounty, and how many extra bosses the late waves bring. */
export const DIFFICULTIES: Record<Difficulty, { name: Text; hp: number; count: number; dmg: number; gold: number; lives: number; bounty: number; elite: number }> = {
  easy: { name: tx('易', 'Easy'), hp: .8, count: .8, dmg: .8, gold: 1.2, lives: 30, bounty: 1.1, elite: -1 },
  normal: { name: tx('中', 'Normal'), hp: 1, count: 1, dmg: 1, gold: 1, lives: 20, bounty: 1, elite: 0 },
  hard: { name: tx('难', 'Hard'), hp: 1.18, count: 1.15, dmg: 1.15, gold: 1, lives: 15, bounty: .97, elite: 1 },
  expert: { name: tx('超难', 'Expert'), hp: 1.38, count: 1.3, dmg: 1.3, gold: .95, lives: 10, bounty: .95, elite: 2 },
}
/** Harder difficulties ease in: the first wave gets a quarter of the extra health and numbers, the ninth all of it. */
const ease = (mul: number, w: number) => (mul <= 1 ? mul : 1 + (mul - 1) * Math.min(1, .25 + .095 * (w - 1)))

function pickWeighted(rng: () => number, entries: [string, number][]) {
  const total = entries.reduce((sum, [, w]) => sum + w, 0)
  let r = rng() * total
  for (const [k, w] of entries) if ((r -= w) <= 0) return k
  return entries[entries.length - 1][0]
}

const POOLS: Record<string, string[]> = {
  basic: ['grunt', 'wolf', 'skeleton'],
  swarm: ['rat', 'scarab', 'gremlin', 'grunt', 'skeleton', 'pikeling', 'legionary'],
  ranks: ['pikeling', 'legionary', 'terracotta'],
  regen: ['troll', 'mosshulk', 'bloodlord'],
  airswarm: ['crow', 'bat'],
  fast: ['wolf', 'boarrider', 'spider'],
  medium: ['orc', 'spider', 'shaman', 'wraith', 'crossbow', 'boarrider'],
  support: ['shaman', 'medic', 'summoner', 'aegis', 'drummer'],
  escorts: ['medic', 'shaman', 'crossbow', 'drummer', 'summoner'],
  drums: ['drummer'],
  heavy: ['knight', 'troll', 'warlock', 'golem', 'hurler', 'aegis', 'mosshulk', 'bloodlord'],
  armored: ['knight', 'golem', 'aegis', 'troll'],
  arcane: ['wraith', 'warlock', 'summoner', 'shaman'],
  siege: ['crossbow', 'hurler', 'troll', 'golem'],
  air: ['bat', 'gargoyle', 'wyvern'],
  fusion: ['mudling'],
}
/** How a wave marches: a plain column, heavies in front with a pause behind them, squads of a heavy with its escorts,
 * a swarm in pulses, or drilled troops in blocks from kerb to kerb. */
export type Formation = 'column' | 'vanguard' | 'escort' | 'flood' | 'ranks'
/** Wave themes: which pools make up the wave and in what shares, how tightly they march, how many more of them come,
 * and the formations they can take. */
type Theme = { key: string; parts: [string, number][]; gap: number; count: number; from: number; formations: Formation[] }
const THEMES: Theme[] = [
  { key: 'mixed', parts: [['basic', .2], ['swarm', .15], ['medium', .3], ['heavy', .2], ['support', .15]], gap: 1, count: 1, from: 1, formations: ['column', 'column', 'vanguard'] },
  { key: 'rush', parts: [['fast', .5], ['swarm', .3], ['medium', .2]], gap: .6, count: 1.05, from: 2, formations: ['column'] },
  { key: 'swarm', parts: [['swarm', .8], ['escorts', .08], ['medium', .12]], gap: .5, count: 1.05, from: 1, formations: ['flood'] },
  { key: 'armored', parts: [['armored', .5], ['escorts', .2], ['swarm', .3]], gap: 1.1, count: 1, from: 5, formations: ['vanguard', 'escort'] },
  { key: 'warband', parts: [['heavy', .4], ['escorts', .3], ['medium', .3]], gap: 1, count: 1, from: 7, formations: ['escort'] },
  { key: 'arcane', parts: [['arcane', .5], ['swarm', .25], ['support', .25]], gap: 1, count: 1, from: 13, formations: ['column', 'escort'] },
  { key: 'air', parts: [['air', .4], ['airswarm', .2], ['basic', .2], ['medium', .2]], gap: .9, count: 1, from: 4, formations: ['column'] },
  { key: 'skyswarm', parts: [['airswarm', .65], ['air', .1], ['swarm', .25]], gap: .5, count: 1, from: 9, formations: ['flood'] },
  { key: 'siege', parts: [['siege', .45], ['escorts', .25], ['swarm', .3]], gap: 1.1, count: 1, from: 10, formations: ['vanguard', 'escort'] },
  { key: 'drums', parts: [['swarm', .45], ['fast', .25], ['drums', .12], ['medium', .18]], gap: .6, count: 1.05, from: 14, formations: ['flood', 'column'] },
  { key: 'fusion', parts: [['fusion', .5], ['basic', .25], ['medium', .25]], gap: .8, count: 1, from: 16, formations: ['column'] },
  { key: 'horde', parts: [['swarm', .3], ['medium', .25], ['heavy', .2], ['air', .1], ['support', .15]], gap: .7, count: 1.1, from: 8, formations: ['vanguard', 'column'] },
  { key: 'legion', parts: [['ranks', .68], ['drums', .08], ['medium', .12], ['heavy', .12]], gap: .9, count: 1.1, from: 5, formations: ['ranks'] },
  { key: 'undying', parts: [['regen', .5], ['swarm', .3], ['escorts', .2]], gap: 1, count: 1, from: 22, formations: ['vanguard', 'escort'] },
]
/** Drilled troops never straggle: whatever the wave, they come in blocks, this many abreast and this far between ranks. */
const DRILL: Record<string, { files: number; step: number }> = {
  pikeling: { files: 6, step: .66 }, legionary: { files: 5, step: .74 }, terracotta: { files: 5, step: .78 },
}
const BLOCK_RANKS = 6, BLOCK_PAUSE = 1.3
/** Seconds from a group's first unit to its last. */
export const groupSpan = (g: Pick<SpawnGroup, 'count' | 'gap' | 'ranks'>) => (Math.ceil(g.count / (g.ranks ?? 1)) - 1) * g.gap
/** Rough threat of a boss in grunt equivalents, so a wave's bosses come out of its budget. */
const BOSS_THREAT: Record<1 | 2 | 3, number> = { 1: 40, 2: 110, 3: 300 }
/** How much stronger than an ordinary wave a boss wave may be, bosses included. */
const BOSS_WAVE: Record<1 | 2 | 3, number> = { 1: 1.25, 2: 1.45, 3: 1.85 }
/** Most units a single kind brings to one wave (swarm units many more), and the most a wave fields in all; budget
 * beyond that buys stronger units instead. */
const KIND_CAP = 80
const TINY_CAP = 150
const WAVE_CAP = 260

/** Wave strength in grunt equivalents before regional health scaling: small openers, then growing with the gold the
 * player banks from earlier waves, faster than linearly in the second half of a level. */
export const waveBudget = (n: number, w: number) =>
  (6 + .56 * effective(n)) * (1 + .25 * (w - 1) + .013 * (w - 1) ** 2) * (n <= 2 ? .85 : 1)

/** How many roads' worth of ground the lanes cover: 1 when they share one road, up to the lane count when they never meet.
 * Counted on a grid of 1.5 m cells: the cells any lane crosses, over the cells one lane crosses on average. */
export function laneSpread(map: MapDef): number {
  const lanes = map.paths.slice(0, map.lanes)
  const all = new Set<number>()
  let each = 0
  for (const p of lanes) {
    const own = new Set<number>()
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1], d = Math.hypot(b.x - a.x, b.z - a.z)
      for (let t = 0; t < d; t += .5) {
        const key = Math.floor((a.x + (b.x - a.x) * t / d) / 1.5) * 1000 + Math.floor((a.z + (b.z - a.z) * t / d) / 1.5)
        own.add(key)
        all.add(key)
      }
    }
    each += own.size
  }
  return lanes.length ? all.size / (each / lanes.length) : 1
}
/** Waves and bosses ease off where the roads run apart and the towers have to split up. */
const LANE_TAX = .25, BOSS_LANE_TAX = .45
/** Long roads keep enemies under fire for longer, so a level's numbers and boss health grow with the average length of
 * its roads, measured against a reference road. */
const ROAD_REFERENCE = 40, ROAD_EXPONENT = .6
export function roadFactor(map: Pick<MapDef, 'paths' | 'lanes'>) {
  const roads = map.paths.slice(0, map.lanes)
  return (roads.reduce((t, p) => t + pathLength(p), 0) / roads.length / ROAD_REFERENCE) ** ROAD_EXPONENT
}
/** Each level's numbers and boss health on top of the formulas and its road length, so the campaign climbs steadily from
 * easy to hard instead of following the luck of each map and wave mix. A kill's bounty and experience are divided by the
 * same factor (see LevelDef.crowd), so a level pays out the same however many come. Set for an autopilot whose hero has
 * never fought, and frozen since: saved battles rebuild their waves from it. New battles add VIGOR in strength.ts. */
export const LEVEL_TUNE: number[] = [
  1, 1, 0.92, 0.75, 0.54, 0.5, 0.57, 0.46, 0.3, 0.5, 0.6, 0.86, 0.81, 0.47, 0.83, 0.82, 0.73, 0.96, 0.8, 0.98,
  1, 0.89, 0.66, 0.92, 1, 0.93, 1.19, 1.05, 1.05, 0.76, 0.7, 1.09, 0.96, 1.22, 1.18, 0.94, 1.44, 1.01, 0.98, 1.02,
  1.15, 1, 0.89, 1.2, 1.05, 1.47, 0.55, 0.83, 0.96, 0.66, 1.02, 1, 0.96, 0.94, 2.45, 0.98, 1.09, 1.32, 1.02, 1.66,
  0.98, 1.27, 1.21, 1.57, 1.35, 1.08, 1.12, 1.4, 1.39, 0.92, 1.25, 1.35, 0.89, 0.76, 1.35, 0.82, 1.19, 1.61, 0.93, 1.31,
]
/** Hard and expert on top of LEVEL_TUNE, set against two players who grew on the way to the level: a knight with the
 * experience, skill ranks and star workshop of the normal campaign, and one who played the same difficulty from the
 * first level. The harder settings then stay hard as the player grows. The square root of each factor goes into the
 * numbers and the other into every enemy's health, so a big factor makes tougher enemies rather than an endless crowd.
 * Hard's factor stays under expert's times the ratio of their health settings, so expert never sends a weaker level.
 * Frozen like LEVEL_TUNE. */
export const DIFFICULTY_TUNE: Record<'hard' | 'expert', number[]> = {
  hard: [
    1, 1.05, 1.2, 1.17, 1.78, 2.08, 1.89, 2.41, 1.19, 3.66, 2.19, 1, 2.44, 2.91, 1.11, 3, 1, 2.29, 1.09, 1.4,
    1.99, 1.49, 1.59, 2.76, 2.43, 2.17, 2.08, 1.42, 5.21, 1.39, 2.65, 2.73, 1.59, 1.64, 1.92, 1.35, 2.12, 1.96, 3.03, 1.89,
    2.72, 2.86, 3.33, 1.69, 3.75, 2.53, 3.98, 3.05, 1.6, 2.59, 2.6, 3.32, 2.52, 2.28, 2.7, 2.25, 3.45, 2.22, 2.09, 2.21,
    3.07, 1.67, 1.74, 2.16, 3.36, 2.17, 4.54, 2.35, 2, 2.51, 2.47, 2.99, 2.9, 4.7, 1.53, 4.1, 1.81, 2.28, 2.4, 3.27,
  ],
  expert: [
    1, 1.1, 1.3, 1.42, 1.87, 1.78, 2.71, 3.46, 3.02, 3.13, 2.08, 1.12, 2.36, 2.49, 1.23, 2.57, 1.97, 1.96, 1, 1.36,
    1.71, 1.55, 1.83, 2.36, 2.94, 1.86, 1.78, 1.22, 4.46, 1.19, 2.27, 2.34, 1.36, 1.41, 1.65, 2.04, 1.88, 1.68, 2.6, 1.62,
    2.52, 2.45, 2.85, 1.67, 3.21, 2.17, 3.41, 2.61, 1.37, 2.22, 2.23, 2.84, 2.16, 1.95, 2.31, 1.93, 2.95, 1.9, 1.79, 2.1,
    2.63, 1.67, 1.49, 1.85, 3.58, 2.03, 3.89, 2.01, 1.97, 2.15, 2.12, 2.56, 2.48, 4.02, 1.38, 3.51, 1.55, 1.95, 2.29, 2.8,
  ],
}
// Unfinished battles must be able to reconstruct the original waves on every difficulty.
const LEGACY_OPENING = { density: [.64, .42, .6], hard: [1, 1.79, 2.17], expert: [1, 2.04, 2.18] }

/** A level's extra numbers and health on hard or expert: the square root of its DIFFICULTY_TUNE entry. */
function veteranFactor(n: number, difficulty: Difficulty, legacy: boolean) {
  if (difficulty !== 'hard' && difficulty !== 'expert') return 1
  const original = legacy ? LEGACY_OPENING[difficulty][n - 1] : undefined
  return Math.sqrt(original ?? DIFFICULTY_TUNE[difficulty][n - 1] ?? 1)
}

/** First wave of an elite wave (several mini bosses together) by difficulty, and the level they start on. */
const ELITE_FROM: Record<Difficulty, number> = { easy: 46, normal: 32, hard: 24, expert: 18 }

/** Cave routes (index into map.paths) and the wave on which each opens. */
interface CaveLane { path: number; wave: number }

interface Batch { kind: string; amount: number; gap: number; role: Role }

/** Turns a wave's batches into spawn groups in the chosen formation; returns them and when the column has marched out. */
function assemble(batches: Batch[], formation: Formation, lanes: number, w: number): { groups: SpawnGroup[]; end: number } {
  const groups: SpawnGroup[] = []
  const lane = (i: number) => (i + w) % lanes
  // A big batch splits across every road, so maps with several gates get pincers.
  const spread = (b: Batch, at: number, index: number, gap = b.gap, amount = b.amount) => {
    const roads = lanes > 1 && amount >= lanes ? lanes : 1
    let left = amount
    for (let p = 0; p < roads; p++) {
      const share = p === roads - 1 ? left : Math.round(amount / roads)
      left -= share
      if (share > 0) groups.push({ kind: b.kind, count: share, gap, delay: at + p * .4, path: lane(p + index) })
    }
    return amount / roads * gap
  }
  const column = (list: Batch[], start: number) => {
    // Fast units lead, the main body follows, escorts walk among them, heavies close the column.
    const order = (b: Batch) => (b.role === 'fast' ? 0 : b.role === 'escort' ? 2 : b.role === 'heavy' ? 3 : 1)
    let delay = start, bodyStart = -1
    ;[...list].sort((a, b) => order(a) - order(b)).forEach((b, index) => {
      if (order(b) === 1 && bodyStart < 0) bodyStart = delay
      const at = b.role === 'escort' ? Math.max(start, bodyStart) + 1.5 : delay
      const span = spread(b, at, index, b.role === 'escort' ? b.gap * 2.2 : b.gap)
      // Emberlings trail the mudlings so the pairs catch up mid-road.
      if (b.kind === 'mudling') { delay += 3; return }
      if (b.role !== 'escort') delay += Math.max(2, span * .8)
    })
    return delay
  }
  /** Each heavy marches with escorts right behind it on its road. Returns when the last squad set off. */
  const squads = (heavy: Batch[], escort: Batch[], start: number) => {
    const at: number[] = [], road: number[] = []
    let t = start
    for (const b of heavy) for (let i = 0; i < b.amount; i++) {
      at.push(t); road.push(lane(at.length - 1))
      groups.push({ kind: b.kind, count: 1, gap: 1, delay: t, path: road[road.length - 1] })
      t += Math.max(3, b.gap * 1.6)
    }
    let j = 0
    for (const b of escort) for (let i = 0; i < b.amount; i++, j++) {
      const k = j % at.length
      groups.push({ kind: b.kind, count: 1, gap: 1, delay: at[k] + 1 + Math.floor(j / at.length) * .8, path: road[k] })
    }
    return at.length ? at[at.length - 1] : start
  }
  const heavy = batches.filter(b => b.role === 'heavy'), escort = batches.filter(b => b.role === 'escort')
  const others = batches.filter(b => b.role !== 'heavy' && b.role !== 'escort')
  if (formation === 'vanguard' && heavy.length) {
    // Heavies open the wave with their escorts and the rest follows after a pause, so the tanks reach the towers at the
    // back just as the main body meets the ones in front.
    const last = squads(heavy, escort, 0)
    const count = heavy.reduce((n, b) => n + b.amount, 0)
    return { groups, end: column(others, last + 7 + Math.min(8, count * .8)) }
  }
  if (formation === 'escort' && heavy.length) {
    // Squads of a heavy and its escorts march among a steady stream of the rest.
    const last = squads(heavy, escort, 2)
    return { groups, end: Math.max(last, column(others, 0)) }
  }
  // Drums, champions and skirmishers of a legion set off once its first block is through the gate.
  if (formation === 'ranks') return { groups, end: column(batches, 5) }
  if (formation === 'flood') {
    const swarm = others.filter(b => b.role === 'swarm')
    const rest = [...others.filter(b => b.role !== 'swarm'), ...heavy, ...escort]
    const total = swarm.reduce((n, b) => n + b.amount, 0)
    if (total >= 12) {
      // The swarm pours in pulses, with its companions riding in the middle of each one.
      const pulses = Math.max(1, Math.min(3, Math.round(total / 30)))
      let t = 0
      for (let p = 0; p < pulses; p++) {
        const part = (b: Batch) => (p === pulses - 1 ? b.amount - Math.round(b.amount / pulses) * (pulses - 1) : Math.round(b.amount / pulses))
        let longest = 0
        swarm.forEach((b, i) => { const n = part(b); if (n > 0) longest = Math.max(longest, spread(b, t, i + p, Math.max(.18, b.gap * .55), n)) })
        rest.forEach((b, i) => { const n = part(b); if (n > 0) spread(b, t + 1.5 + i * .7, i + p + 1, b.gap * 1.4, n) })
        t += longest + 5
      }
      return { groups, end: t }
    }
  }
  return { groups, end: column(batches, 0) }
}

/** Sends drilled troops off in blocks of a few ranks with a pause between them, on every road at once. They keep their
 * distance whatever the wave's size, so units that could not set off by the limit stay at home. */
function drill(batches: Batch[], start: number, limit: number, lanes: number, w: number, duels: boolean) {
  const groups: SpawnGroup[] = []
  let t = start
  batches.forEach((b, index) => {
    const { files, step } = DRILL[b.kind], gap = step / ENEMIES[b.kind].speed
    const share = limit - (limit - start) * (1 - (index + 1) / batches.length)
    // Full ranks only, and at least two of them.
    const amount = Math.max(2, Math.round(b.amount / files)) * files
    const roads = lanes > 1 && amount >= files * lanes * 2 ? lanes : 1
    let left = amount, longest = 0
    for (let p = 0; p < roads; p++) {
      let men = p === roads - 1 ? left : Math.round(amount / roads / files) * files
      // On four roads, rounding ten ranks to 3+3+3+1 leaves a solitary row.
      if (duels) men = Math.min(men, left - (roads-p-1) * 2 * files)
      left -= men
      let at = t + p * .4
      while (men > 0) {
        const room = Math.max(2, Math.floor((share - at) / gap) + 1)
        if (at > t + 1 && at > share - gap * 2) break
        // A last block of a single rank joins the block before it.
        const count = Math.min(room * files, men <= files * (BLOCK_RANKS + 1) ? men : files * BLOCK_RANKS)
        groups.push({ kind: b.kind, count, gap, delay: at, path: (p + index + w) % lanes, ranks: files })
        men -= count
        at += Math.ceil(count / files) * gap + BLOCK_PAUSE
      }
      longest = Math.max(longest, at)
    }
    t = longest
  })
  return { groups, end: t }
}

/** Seconds a wave's army takes to march in at most, and the shortest gap between two units of a group. */
export const marchTime = (w: number) => 16 + 1.4 * w
const MIN_GAP = .04

function buildWaves(n: number, flavour: Record<string, number>, bossPlan: BossPlan, pathCount: number, rng: () => number,
  caves: CaveLane[], diff: Difficulty, spread = 1, tuneF = 1, airdrops = false, duels = false, { count: headcount, hp: health }: { count: number; hp: number } = DIFFICULTIES[diff]): WaveDef[] {
  // A level tuned harder brings up to half as many units again before the rest of its strength goes into tougher units,
  // so hard levels get bigger crowds rather than only thicker hides.
  const capScale = Math.min(1.5, Math.max(1, tuneF))
  const tune = DIFFICULTIES[diff]
  const count = waveCount(n)
  // Commanders have a dedicated formation. Keep them out of the automatic
  // debut groups, particularly when reconstructing a pre-tactics save.
  const unlocked = Object.keys(ENEMY_UNLOCK).filter(k => ENEMY_UNLOCK[k] <= n && !HORDE_COMMANDERS.includes(k) && !SPECIALISTS.includes(k) && !isRival(k) && !isTrick(k))
  // Splash counters take existing marching slots after the wave budget and reserves are final.
  const newest = unlocked.filter(k => ENEMY_UNLOCK[k] === n && !ENEMIES[k].absorb && !ENEMIES[k].ward)
  let early = false
  let swarmPool = false
  // Fast runners are rare in the first waves, where a few leaks hurt most; swarm waves favour the lightest units.
  const weight = (k: string) => (flavour[k] ?? .5) * (ENEMY_UNLOCK[k] >= n - 4 ? 1.5 : 1) * (early && ENEMIES[k].speed >= 1.5 ? .25 : 1)
    * (swarmPool && isTiny(k) ? 3 : 1)
  // The first waves keep to light units, so the player has time to build before heavies and big flyers turn up.
  let heavyCap = Infinity
  // Each wave draws from its own stream, seeded once per wave from the level's, so a change in one wave (or in the level's
  // tuning, which decides how many units get swapped for stronger ones) leaves the others as they were.
  let wr = rng
  const pick = (pool: string[], avoid: string[] = []) => {
    const options = pool.filter(k => unlocked.includes(k) && !avoid.includes(k) && (THREAT[k] ?? 2) <= heavyCap)
    swarmPool = pool === POOLS.swarm || pool === POOLS.airswarm
    const choice = options.length ? pickWeighted(wr, options.map(k => [k, weight(k)])) : null
    swarmPool = false
    return choice
  }
  const minis = (k: number, skip?: string) => {
    // Extra mini bosses: the chapter's own first, then the previous chapter's, never the one leading the wave.
    const all = bossPlan.minis.filter(b => b !== skip)
    return Array.from({ length: k }, (_, i) => all[i % all.length])
  }
  const eliteWaves = new Set<number>()
  if (n >= ELITE_FROM[diff] && count >= 10) {
    for (const f of count >= 16 ? [.55, .8] : [.7]) {
      let w = Math.round(count * f)
      while (w % 5 === 0 || w >= count) w--
      eliteWaves.add(w)
    }
  }
  const waves: WaveDef[] = []
  let last = '', lastAir = -9
  for (let w = 1; w <= count; w++) {
    wr = seeded(1 + Math.floor(rng() * 2147483646))
    heavyCap = w <= 2 ? 4 : w <= 4 ? 7.5 : Infinity
    early = w <= 3
    const final = w === count
    const boss: 1 | 2 | 3 | undefined = final ? 3 : w % 10 === 0 ? 2 : w % 5 === 0 ? 1 : undefined
    const elite = eliteWaves.has(w)
    // A breather after each boss wave and a push just before the next one keep the rhythm uneven.
    const rhythm = (w > 1 && (w - 1) % 5 === 0 ? .82 : w % 5 === 4 ? 1.1 : 1) * (.9 + wr() * .25)
    const full = waveBudget(n, w) * ease(headcount, w) * rhythm / (1 + LANE_TAX * (spread - 1))
    let budget = full
    const parts: { kind: string; share: number }[] = []
    const add = (kind: string | null, share: number) => {
      if (!kind || share <= 0) return
      const same = parts.find(p => p.kind === kind)
      if (same) same.share += share
      else parts.push({ kind, share })
    }
    let theme: Theme
    if (w === 1) theme = { key: 'opener', parts: n >= 3 ? [['basic', .5], ['swarm', .5]] : [['basic', 1]], gap: 1, count: 1, from: 1, formations: ['column'] }
    else if (w === 2) theme = { key: 'second', parts: [['basic', .45], ['swarm', .2], ['medium', .35]], gap: 1, count: 1, from: 1, formations: ['column'] }
    else {
      // Air raids need a few waves between them, and only come once the player has had time for anti-air: a raid from wave 5,
      // a whole sky of crows from wave 7.
      const options = THEMES.filter(t => t.from <= n && t.key !== last && (!t.parts.some(([pool]) => pool === 'air' || pool === 'airswarm')
        || t.key === 'horde' || (w >= (t.key === 'skyswarm' ? 7 : 5) && w - lastAir >= 3)) && (t.key !== 'rush' || w >= 5)
        && t.parts.some(([pool]) => POOLS[pool].some(k => unlocked.includes(k))))
      // Each stretch of five waves runs quick, swarm, tough, then a push into the boss wave, so no two waves feel alike.
      const slot = w % 5
      const themeWeight = (t: Theme) => (t.key === 'horde' ? (w > count * .6 ? 2 : .3) : t.key === 'mixed' ? 1.3 : t.key === 'legion' ? 2 : 1)
        * (slot === 3 && (t.formations.includes('flood') || t.key === 'legion') ? 3 : 1)
        * (slot === 4 && (t.key === 'armored' || t.key === 'siege' || t.key === 'warband') ? 2.5 : 1)
        * (slot === 1 && t.key === 'rush' ? 1.8 : 1)
      const key = options.length ? pickWeighted(wr, options.map(t => [t.key, themeWeight(t)])) : 'mixed'
      theme = options.find(t => t.key === key) ?? THEMES[0]
    }
    last = theme.key
    const formationRoll = wr()
    if (theme.parts.some(([pool]) => pool === 'air' || pool === 'airswarm') && theme.key !== 'horde') lastAir = w
    // Bosses come out of the wave's budget: the more of them, the fewer minions march with them.
    const bosses: string[] = []
    if (boss === 1) {
      // Waves 5 and 15 bring the chapter's two mini bosses in turn, 25 the first again.
      const own = bossPlan.minis[Math.floor(w / 10) % 2]
      bosses.push(own)
      const extra = Math.max(0, (n >= 35 ? 1 : 0) + (n >= 60 ? 1 : 0) + (w >= 10 ? tune.elite : Math.min(0, tune.elite)))
      bosses.push(...minis(extra, own))
    } else if (boss === 2) {
      // Waves 10 and 20 bring the two big bosses in turn.
      const own = bossPlan.bigs[(w / 10 - 1) % bossPlan.bigs.length]
      bosses.push(own)
      const extra = Math.max(0, (n >= 45 ? 1 : 0) + (n >= 65 ? 1 : 0) + tune.elite)
      bosses.push(...minis(extra))
      if (w >= 20 && n >= 55 && tune.elite > 0) bosses.push(bossPlan.bigs.find(b => b !== own) ?? own)
    } else if (boss === 3) {
      if (n >= 50 || (n >= 40 && tune.elite >= 2)) bosses.push(bossPlan.bigs[0])
      const extra = Math.max(0, (n >= 70 ? 2 : n >= 30 ? 1 : 0) + tune.elite)
      bosses.push(...minis(extra))
      bosses.push(bossPlan.final)
    }
    if (elite) {
      const k = Math.max(1, Math.min(6, 2 + Math.floor((n - ELITE_FROM[diff]) / 16) + Math.max(0, tune.elite)))
      bosses.push(...minis(k))
    }
    if (bosses.length) {
      // The wave's own boss always comes; extra bosses only as far as the budget allows.
      const cap = full * (elite ? 1.35 : BOSS_WAVE[boss ?? 1])
      const threat = (k: string) => BOSS_THREAT[(ENEMIES[k].boss ?? 1) as 1 | 2 | 3]
      const keep = elite ? 0 : 1
      // An elite wave keeps at least three mini bosses whatever the budget: that crowd of bosses is what makes it elite.
      while (bosses.length > Math.max(keep, elite ? 3 : 1) && bosses.reduce((t, k) => t + threat(k), 0) > cap - full * .3) {
        // Drop the weakest extra boss first; the wave's own boss is the first or the last in the list.
        let drop = -1
        bosses.forEach((k, i) => {
          if (!elite && (i === 0 && boss !== 3)) return
          if (boss === 3 && i === bosses.length - 1) return
          if (drop < 0 || threat(k) < threat(bosses[drop])) drop = i
        })
        if (drop < 0) break
        bosses.splice(drop, 1)
      }
      budget = Math.max(full * .3, cap - bosses.reduce((t, k) => t + threat(k), 0))
    }
    for (const [pool, share] of theme.parts) {
      if (pool === 'fusion') {
        // Fusing pairs come together so they can meet on the road.
        if (unlocked.includes('mudling')) { add('mudling', share * .55); add('emberling', share * .45) }
        else add(pick(POOLS.basic), share)
        continue
      }
      add(pick(POOLS[pool], parts.map(p => p.kind)) ?? pick(POOLS[pool]) ?? pick(POOLS.basic), share)
    }
    // Flyers turn up in other waves now and then once bats are around.
    const airy = theme.parts.some(([pool]) => pool === 'air' || pool === 'airswarm')
    if (w >= 3 && !airy && w % 3 === 0 && unlocked.includes('bat')) { parts[0].share -= .15; add(pick(POOLS.air), .15 + Math.min(.07, n * .002)) }
    // A newcomer debuts early so the player meets it: light ground units in waves 2–3, flyers and heavier units in
    // waves 3–4, and the heaviest only once the opening waves are over.
    for (const kind of newest) {
      if (parts.some(p => p.kind === kind)) continue
      const first = ENEMIES[kind].flying || (THREAT[kind] ?? 2) > 4 ? 3 : 2
      if ((w === first || w === first + 1) && (THREAT[kind] ?? 2) <= heavyCap) { parts[0].share -= .25; add(kind, .25) }
    }
    // Units that shut towers down, raise more units or heal work in small teams: a crowd of them would leave nothing to
    // shoot back, or heal each other faster than the towers can hurt them.
    const teamCap = (kind: string) => {
      const def = ENEMIES[kind]
      return def.disable || def.summon ? 2 + Math.floor(w / 5) : def.heal ? 3 + Math.floor(w / 4) : Infinity
    }
    const bulk = (pool: string[]) => pool.filter(k => teamCap(k) === Infinity)
    // A huge share of one cheap kind buys some stronger units instead, so late waves grow tougher, not just longer.
    // The level's tuning scales the numbers before the caps, so small teams stay small on every level.
    const amountOf = (p: { kind: string; share: number }) => budget * theme.count * tuneF * p.share / (THREAT[p.kind] ?? 2)
    const convert = (part: { kind: string; share: number }, keepUnits: number) => {
      const threat = THREAT[part.kind] ?? 2
      const keep = keepUnits * threat / (budget * theme.count * tuneF)
      const stronger = pick(bulk(threat < 3 ? POOLS.medium : POOLS.heavy), parts.map(p => p.kind)) ?? pick(bulk(POOLS.heavy))
      if (stronger && stronger !== part.kind) add(stronger, part.share - keep)
      else if (teamCap(part.kind) === Infinity) return
      part.share = keep
    }
    // Drilled troops keep their distance, so only as many come as can march in within the wave's time.
    const drilledKinds = parts.filter(p => DRILL[p.kind]).length
    const drillCap = (kind: string) => {
      const drill = DRILL[kind]
      if (!drill) return Infinity
      const block = BLOCK_RANKS * drill.step / ENEMIES[kind].speed + BLOCK_PAUSE
      return marchTime(w) * .8 / drilledKinds / block * BLOCK_RANKS * drill.files * Math.min(2, pathCount)
    }
    const team = new Map<string, number>()
    for (const part of [...parts]) {
      const room = Math.max(0, teamCap(part.kind) - (team.get(part.kind) ?? 0))
      const cap = Math.min((isTiny(part.kind) ? TINY_CAP : KIND_CAP) * capScale, room, drillCap(part.kind))
      if (amountOf(part) > cap) convert(part, cap)
      team.set(part.kind, (team.get(part.kind) ?? 0) + amountOf(part))
    }
    // The cap on a wave's numbers follows its rhythm too, so the late waves that reach it still differ in size.
    const waveCap = WAVE_CAP * rhythm * capScale
    for (let guard = 0; guard < 4; guard++) {
      const total = parts.reduce((t, p) => t + amountOf(p), 0)
      if (total <= waveCap) break
      const largest = parts.reduce((a, b) => (amountOf(b) > amountOf(a) ? b : a))
      convert(largest, Math.max(amountOf(largest) * .4, amountOf(largest) - (total - waveCap)))
    }
    const theGap = (k: string) => {
      const threat = THREAT[k] ?? 2
      return Math.max(isTiny(k) ? .18 : .32, Math.min(2.2, .55 + threat * .12) / Math.sqrt(ENEMIES[k].speed) * theme.gap)
    }
    const batches: Batch[] = parts.filter(p => p.share > 0)
      .map(p => ({ kind: p.kind, amount: Math.max(1, Math.round(amountOf(p))), gap: theGap(p.kind), role: roleOf(p.kind) }))
    const formation = theme.formations[Math.floor(formationRoll * theme.formations.length)]
    const drilled = batches.filter(b => DRILL[b.kind])
    const assembled = assemble(batches.filter(b => !DRILL[b.kind]), formation, pathCount, w)
    const groups = assembled.groups
    // A big crowd pours in faster rather than trickling on for minutes: every wave marches in within a set time, a little
    // longer for each wave, so a large wave arrives as a dense swarm.
    const span = Math.max(0, ...groups.map(g => g.delay + groupSpan(g)))
    // Heavies that open the way for drilled troops leave them the second half of it.
    const room = marchTime(w) * (formation === 'vanguard' && drilled.length ? .5 : 1)
    const squeeze = span > room ? room / span : 1
    for (const g of groups) {
      g.delay *= squeeze
      g.gap = Math.max(MIN_GAP, g.gap * squeeze)
    }
    let end = assembled.end * squeeze
    if (drilled.length) {
      const heavies = formation === 'vanguard' ? groups.filter(g => roleOf(g.kind) === 'heavy').map(g => g.delay) : []
      const army = drill(drilled, heavies.length ? Math.max(...heavies) + 2 : 0, marchTime(w), pathCount, w, duels)
      groups.push(...army.groups)
      end = Math.max(end, army.end)
    }
    // On levels with paratroops, every third wave sends some of its foot soldiers over the defence by air.
    if (airdrops && w >= 4 && w % 3 === 1) {
      const from = groups.filter(g => !ENEMIES[g.kind].flying && !ENEMIES[g.kind].boss && !ENEMIES[g.kind].fuse && !ENEMIES[g.kind].escort
        && (THREAT[g.kind] ?? 2) < 7 && g.count >= Math.max(6, (g.ranks ?? 0) * 3))
      if (from.length) {
        const g = from.reduce((a, b) => (b.count > a.count ? b : a))
        const total = groups.reduce((t, o) => t + o.count, 0)
        const jumpers = Math.min(Math.floor(g.count / 2), 16 + w, Math.max(3, Math.round(total * .14 / Math.max(1, (THREAT[g.kind] ?? 2) * .5))))
        // Drilled troops give up whole ranks and keep two, so the rest still march as a block.
        const jump = g.ranks ? Math.min(g.count - g.ranks * 2, Math.max(1, Math.round(jumpers / g.ranks)) * g.ranks) : jumpers
        const near = .2 + wr() * .16
        g.count -= jump
        groups.push({ kind: g.kind, count: jump, gap: .28, delay: round2(3 + wr() * Math.max(2, end * .4)), path: g.path, drop: [round2(near), round2(near + .24)] })
      }
    }
    // Once a cave has burst open, part of every wave pours out of it.
    for (const cave of caves) {
      if (w < cave.wave) continue
      groups.forEach((g, i) => {
        if (g.drop || (i % 3 !== 1 && !(groups.length === 1 && w === cave.wave))) return
        g.path = cave.path
        if (w !== cave.wave || g.delay >= 3) return
        g.delay = 3
        // A crowd held back by the rockfall comes out closer together, so the wave still marches in on time.
        const steps = Math.ceil(g.count / (g.ranks ?? 1)) - 1
        if (!g.ranks && steps > 0 && g.delay + groupSpan(g) > marchTime(w)) g.gap = Math.max(MIN_GAP, (marchTime(w) - g.delay) / steps)
      })
    }
    // Bosses arrive one after another through the second half of the wave, the strongest last.
    bosses.sort((a, b) => (ENEMIES[a].boss ?? 0) - (ENEMIES[b].boss ?? 0))
    bosses.forEach((kind, i) => {
      groups.push({ kind, count: 1, gap: 1, delay: Math.max(4, end * .55) + i * 5, path: (w + i) % pathCount })
    })
    // No two waves in a row bring the same number of enemies.
    const size = (list: SpawnGroup[]) => list.reduce((t, g) => t + g.count, 0)
    const army = groups.filter(g => !ENEMIES[g.kind].boss && teamCap(g.kind) === Infinity)
    if (waves.length && army.length && size(groups) === size(waves[waves.length - 1].groups)) army.reduce((a, b) => (b.count > a.count ? b : a)).count++
    const hp = ease(health, w)
    waves.push({ groups, boss: boss ?? (elite ? 1 : undefined), elite: elite || undefined, theme: theme.key, formation,
      hp: hp !== 1 ? Math.round(hp * 1000) / 1000 : undefined })
  }
  return waves
}

const round2 = (v: number) => Math.round(v * 100) / 100

const TIPS: Record<number, Text> = {
  1: tx('点击塔基建塔，点击地面移动英雄，点击树木或石头让英雄采集金币。按 1 至 4 释放技能。',
    'Tap a pad to build, the ground to move the hero, and trees or rocks to harvest gold. Keys 1 to 4 cast skills.'),
  2: tx('束缚塔可以定身地面敌人。迅狼跑得很快，提前拦截。', 'Binding towers root ground foes. Dire wolves are fast, meet them early.'),
  3: tx('炸弹塔的爆炸很大。英雄可以花金币修筑木栅栏。灰狼母冲锋时能穿过士兵，但会被栅栏挡住。',
    'Bomb towers blast wide. The hero can spend gold on barricades. The Grey Wolfmother charges through soldiers, but a barricade stops her.'),
  4: tx('吸血蝠会飞！只有能对空的塔、英雄和精灵才能攻击它们。石桥巨怪会往塔基上扔碎石，连续点击碎石就能清掉。',
    'Bats fly! Only anti-air towers, the hero and elves can hit them. The Bridge Troll throws rubble on pads: tap it repeatedly to clear it.'),
  5: tx('长矛小兵排着方阵涌来，炮塔和炸弹塔一炮能扫倒一片。铁甲骑士护甲很高，用魔法塔或重弩塔对付。',
    'Goblin Pikelings march in blocks: one shell from a cannon or bomb tower clears a whole rank. Iron knights are heavily armored; use magic or heavy crossbows.'),
  6: tx('地图边上有一个封住的山洞，打到一半时会被撞开，怪物会从洞里冲出来。', 'A sealed cave sits at the edge of the map. Halfway through it bursts open and monsters pour out.'),
  7: tx('巫医魔抗很高还会治疗，用物理塔集火。赤尾狐王会闪现向前，靠近城堡的路段也要留几座塔。',
    'Witch doctors resist magic and heal. Focus them with physical towers. The Redtail Fox King blinks ahead, so keep towers near the castle too.'),
  8: tx('中立古塔会自动帮你防守，可以花金币升级，但不能拆除。这一关还有空降兵，会落在道路中段，靠近城堡的地方也要留塔。',
    'Neutral relic towers defend on their own; upgrade them with gold, but they cannot be sold. Paratroops land halfway along the road here, so keep towers near the castle too.'),
  9: tx('地震会震倒地面敌人，还会落下石块。英雄可以把石块敲碎换金币。', 'Earthquakes knock ground enemies down and drop boulders the hero can break for gold.'),
  10: tx('弩手隔着栅栏也能射人，让射程更远的塔先打掉他们。白狼王会冲过士兵，残血时还会狂暴，城门前留一道木栅栏。',
    'Crossbowmen shoot over walls: let towers that outrange them strike first. The White Wolf King charges through soldiers and rages when wounded, so keep a barricade before the gate.'),
  11: tx('元素塔有五种专精。前 14 种防御塔已经解锁。', 'The elemental tower has five specializations. The first 14 towers are now unlocked.'),
  12: tx('火箭塔解锁！「末日发射井」专精会在全图锁定至多 5 个目标，优先对空。中途的地震会震断道路，看到裂缝就去新路旁建塔。',
    'Rocket towers unlocked! The Doomsday Silo specialization locks up to 5 targets anywhere, prioritizing flyers. An earthquake breaks the road halfway through: when the cracks appear, build beside the new one.'),
  13: tx('气球塔解锁！轰炸气球飘得很慢，但能飞到地图上任何地方投弹。幽影是虚体，士兵和城墙拦不住它们。',
    'Balloon towers unlocked! Their bombers drift slowly but reach the whole map. Wraiths are ethereal: soldiers and walls cannot stop them.'),
  14: tx('爆炸鼠巢解锁！老鼠会背着炸弹顺着路冲向敌人。绿洲毒蝎会钻进沙里，从前方的路上冒出来，士兵和城墙都拦不住它。',
    'Bomb Rat Den unlocked! Its rats run down the road into the enemy. The Oasis Stinger burrows and comes up further ahead; soldiers and walls cannot hold it.'),
  15: tx('骑射兵营解锁！骑手会沿着道路迎着敌人骑射，一路没有遇敌就从敌军入口离开。', 'Horse Archer Camp unlocked! Riders go up the road shooting, and leave at the enemy gate if they meet nobody.'),
  20: tx('兵俑军阵魔抗不低，炮塔、炸弹塔和爆炸鼠一炸就碎一排。', 'Terracotta ranks resist magic. Cannons, bombs and bomb rats shatter them by the row.'),
  22: tx('苔背巨人会慢慢回血。火焰塔的灼烧或毒箭能压住它的再生。', 'Mossback Giants slowly regrow. Burns from fire towers or poison arrows stop it.'),
  16: tx('赤砂法老会封印塔基，花金币就能解除封印。它倒下后还会复生一次。', 'The Redsand Pharaoh seals pads; spend gold to break each seal. It also gets up once after it falls.'),
  25: tx('暗巫会封印附近的塔，优先击杀。', 'Dark warlocks disable nearby towers. Kill them first.'),
  26: tx('霜翼巨龙会把防御塔冻进冰块。连续点击被冻住的塔，敲开冰块。', 'The Frost Wyrm freezes towers solid. Tap a frozen tower repeatedly to break the ice.'),
  // From the middle of the campaign on, winning takes a plan: these name the means the player has besides more towers.
  18: tx('星辉工坊可以免费重置。先看敌情总览，再决定这一关把星星押在箭术、炮术还是奥术上。',
    'The star workshop resets for free. Read the forecast first, then decide whether archery, artillery or arcana gets your stars for this battle.'),
  24: tx('有的波次近一半是魔抗部队，箭塔和炮塔要跟上。第一波出发前拆塔全额退款，布局可以多试几次。',
    'Some waves are nearly half magic-proof, so arrows and shells must keep up. Until the first wave sets out a sold tower refunds in full: try a few layouts.'),
  28: tx('飞龙血厚又有魔抗，重弩塔和火箭塔打得动它。天上吃紧就派苍隼出战，能唤来飞龙猎杀空军。',
    'Wyverns are tough and resist magic, but ballistas and rockets bite. Short of anti-air? Cael calls drakes to hunt flyers.'),
  32: tx('守不住就换一套打法：停用这一关用不上的塔，重置工坊，再换一位克制这批敌人的英雄。',
    'Stuck? Change the plan: leave out towers this battle has no use for, reset the workshop, and bring a hero who counters this army.'),
  36: tx('往后光靠英雄守不住了。先把看得见两条路的塔升满、选好专精，再去占远处的塔基。',
    'From here on the hero cannot hold alone. Max and specialize the towers that see two roads before claiming far-off pads.'),
  44: tx('泥怪和火怪碰面就会合体成熔岩兽。让兵营拦住一队，炮火先清掉另一队。',
    'Mudlings and emberlings fuse into magma brutes when they meet. Hold one squad with soldiers and shell the other first.'),
  48: tx('金币富余时可以升级城堡，城楼会自己放箭，收拾漏到城门口的散兵。',
    'With gold to spare, upgrade the castle: its battlements shoot by themselves and pick off stragglers at the gate.'),
  52: tx('这一关的大军多半不怕魔法，金币多留给箭塔、炮塔和炸弹塔。',
    'Most of this army shrugs off magic. Keep the larger part of your gold for arrows, cannons and bombs.'),
  60: tx('最后几波的敌人比开头壮得多。给英雄留好技能，金币别在首领进场前花光。',
    'The last waves are far tougher than the first. Keep the hero’s skills ready and some gold in hand for when the boss enters.'),
  68: tx('空降兵会直接落在半路上，前段的塔打不到它们。城门附近也要有能清场的塔。',
    'Paratroops land halfway down the road, past your forward towers. Keep something that clears crowds near the gate.'),
  76: tx('中段有一波几乎全是魔抗部队，后面还跟着飞兵。提前两波把物理塔升上去，比临时改建稳得多。',
    'One wave in the middle is almost all magic-proof, and flyers follow. Upgrading physical towers two waves ahead beats rebuilding in a hurry.'),
}

// Map features by level: caves that burst open, earthquakes that change a road,
// plain earthquakes, and neutral towers (how many).
const CAVE_LEVELS = new Set([6, 14, 17, 22, 28, 30, 34, 38, 43, 47, 49, 52, 57, 59, 65, 66, 69, 71, 75, 77, 80])
const DETOUR_LEVELS = new Set([10, 12, 15, 19, 24, 28, 32, 35, 38, 40, 44, 45, 49, 51, 54, 56, 60, 62, 64, 67, 69, 71, 73, 76, 77, 80])
// Engineers raise new pads mid-level; sinkholes swallow pads mid-level (towers on them are refunded).
const RAISE_LEVELS = new Set([7, 11, 18, 23, 27, 31, 37, 42, 48, 53, 58, 63, 68, 74, 78])
const SINK_LEVELS = new Set([13, 20, 26, 33, 39, 46, 55, 61, 66, 72, 79])
/** Ruined pads at the start: from level 5, on three levels out of four. */
const ruinCount = (n: number) => (n < 5 || n % 4 === 0 ? 0 : n < 20 ? 1 : n < 50 ? 2 : 3)
/** Levels where some waves bring paratroops. */
export const AIRDROP_LEVELS = new Set([8, 12, 16, 19, 23, 27, 31, 35, 36, 39, 42, 46, 50, 53, 55, 58, 61, 64, 68, 70, 72, 74, 76, 79])
const QUAKE_LEVELS = new Set([9, 17, 26, 36, 41, 47, 58, 65, 75, 79])
const NEUTRAL_LEVELS: Record<number, number> = {
  8: 1, 13: 1, 16: 2, 21: 1, 25: 2, 29: 1, 33: 1, 37: 2, 42: 1, 46: 2, 51: 1, 55: 2, 59: 1, 61: 1, 64: 2, 68: 1, 72: 2, 76: 1, 78: 2,
}

/** Waves on which the final boss makes a brief appearance, away from boss waves. */
function cameoWaves(count: number) {
  const out: number[] = []
  const add = (w: number) => {
    while (w % 5 === 0) w++
    if (w > 1 && w < count && !out.includes(w)) out.push(w)
  }
  if (count >= 8) add(Math.round(count * .45))
  if (count >= 14) add(Math.round(count * .75))
  return out
}

/** The castle each level of a chapter gets unless the chapter names one: humble keeps early on, gates and palaces later. */
const CASTLE_PLAN: CastleStyle[][] = [
  ['keep', 'keep', 'citadel', 'citadel'],
  ['keep', 'citadel', 'greatgate', 'palace'],
  ['citadel', 'greatgate', 'citadel', 'palace'],
]
const castleFor = (chapter: number, index: number) => CASTLE_PLAN[chapter < 5 ? 0 : chapter < 12 ? 1 : 2][index]

/** The site a level is built around, with the chapter's light, weather and story in place of the site's own where it gives them. */
function siteFor(n: number): Site {
  const stage = chapterLevel(n), base = SITE_BY_KEY[stage.site]
  return { ...base, mood: stage.mood ?? base.mood, weather: stage.weather ?? base.weather, vignettes: stage.vignettes ?? base.vignettes,
    story: stage.story ?? base.story }
}

/** Keep each landscape's landmarks, terrain and weather together, even when endless play rolls new roads. */
export function chapterScenery(n: number) {
  const region = chapterIndex(n), chapter = CHAPTERS[region], stage = chapterLevel(n)
  const style: SceneStyle = { features: stage.features, look: chapter.look, fluid: stage.fluid ?? chapter.fluid, road: stage.road ?? chapter.road,
    street: chapter.street, giants: chapter.giants,
    castle: stage.castle ?? castleFor(region, (n - 1) % CHAPTER_SIZE), swap: stage.swap }
  return { biome: chapter.biome, site: siteFor(n), style }
}

// The map does not depend on the difficulty, so every difficulty of a level shares one.
const maps = new Map<string, MapDef>()
function mapFor(n: number, duels: boolean, wonder: boolean): MapDef {
  const routes = duels ? CAMPAIGN_ROUTES[n] : undefined
  const key = (routes ? 'atlas:' : 'template:') + n + (wonder ? ':wonder' : '')
  const hit = maps.get(key)
  if (hit) return hit
  const region = chapterIndex(n), stage = chapterLevel(n)
  const template = stage.template % TEMPLATE_COUNT
  const caves = CAVE_LEVELS.has(n) ? 1 : 0
  const pads = Math.min(16, 9 + Math.floor(n / 6)) + (n > 30 ? 1 : 0) + (TEMPLATE_PATHS[template] - 1) * 2 + caves
  const map = buildMap({ level: n, template, routes, mirrorX: (n + region) % 3 === 2, mirrorZ: n % 2 === 0, pads,
    seed: 9173 + n * 7919, caves, detours: DETOUR_LEVELS.has(n) ? 1 : 0, neutral: NEUTRAL_LEVELS[n] ?? 0, ruins: ruinCount(n),
    raise: RAISE_LEVELS.has(n) ? 2 : 0, sink: SINK_LEVELS.has(n) ? (n > 40 ? 2 : 1) : 0, wonder: wonder && WONDERS[n] ? n : undefined, ...chapterScenery(n) })
  maps.set(key, map)
  return map
}

// On the new routes, separate first approaches require earlier coverage.
// Applied before difficulty scaling. Existing saves retain the old purse.
const ROAD_SUPPLIES: Partial<Record<number, number>> = {
  26:65, 33:35, 38:35, 42:45, 56:85, 60:180, 66:100, 69:50,
}
// Extra coverage on roads where the mixed reserves breach an untrained defence.
// Fixed gold, after difficulty scaling. Pre-reinforcement replays use the original budget.
const REINFORCEMENT_SUPPLIES: Partial<Record<number, number>> = {
  27:50, 35:280, 37:460, 38:150, 39:280, 40:150, 42:555, 44:150, 45:210,
  49:280, 51:150, 52:460, 54:365, 55:460, 56:800, 60:280, 64:365, 66:235,
  67:460, 68:460, 69:280, 71:365, 72:80, 73:540, 78:160, 80:555,
}
// Keep the regenerative and heavily shielded duels from dragging on for
// several minutes on a long road. Does not affect regular waves or old saves.
const DUEL_HEALTH: Partial<Record<number,number>> = {
  1:.22, 2:.15, 6:.31, 16:.32, 25:.35, 32:.54, 37:.56, 52:.6, 64:.68, 67:.4, 68:.67, 69:.78, 75:.39,
}
const cache = new Map<string, LevelDef>()
/** Forget built levels, after LEVEL_TUNE changes. */
export function clearLevelCache() {
  cache.clear()
}
export function getLevel(n: number, difficulty: Difficulty = 'normal', legacy = false, antiSplash = !legacy, tactics = antiSplash, duels = tactics, reinforced = duels, paced = reinforced, rivals = paced, staged = rivals, brisk = staged): LevelDef {
  // The switch for the acts also stands for the rules that concern the heroes and the troops, and those hold on every level.
  const veterans = staged
  brisk &&= veterans
  // Below the first rival nothing changes, and a battle saved there is the same under either rule. The same goes for acts.
  rivals &&= n >= RIVAL_START
  staged &&= rivals && n >= ACT_START
  const key = n + ':' + difficulty + (legacy ? ':legacy' : '') + (antiSplash ? '' : ':original') + (tactics ? ':tactics' : '') + (duels ? ':duels' : '') + (reinforced ? ':reinforced' : '') + (paced ? ':paced' : '') + (rivals ? ':rivals' : '') + (staged ? ':acts' : '') + (veterans ? ':veterans' : '') + (brisk ? ':brisk' : '')
  const hit = cache.get(key)
  if (hit) return hit
  const tune = DIFFICULTIES[difficulty]
  const region = chapterIndex(n), chapter = CHAPTERS[region], stage = chapterLevel(n)
  const rng = seeded(9173 + n * 7919)
  const map = mapFor(n, duels, rivals)
  const count = waveCount(n)
  const events: MapEvent[] = []
  const taken = new Set<number>()
  const slot = (w: number) => {
    let at = Math.max(3, Math.min(count - 1, w))
    while (taken.has(at) && at < count - 1) at++
    taken.add(at)
    return at
  }
  const caveLanes = map.caves.map((cave, i) => {
    const wave = slot(Math.round(count * .35))
    events.push({ kind: 'cave', wave, cave: i })
    return { path: cave.path, wave }
  })
  map.detours.forEach((d, i) => events.push({ kind: 'quake', wave: slot(Math.round(count * .55)), detour: i, rise: d.rise, collapse: d.collapse }))
  if (map.raise.length) events.push({ kind: 'rise', wave: slot(Math.round(count * .4)), pads: map.raise })
  if (map.sink.length) events.push({ kind: 'collapse', wave: slot(Math.round(count * .65)), pads: map.sink })
  if (QUAKE_LEVELS.has(n)) events.push({ kind: 'quake', wave: slot(Math.round(count * .7)) })
  events.sort((a, b) => a.wave - b.wave)
  const bossPlan = bossPlanFor(n)
  const spread = laneSpread(map)
  // New battles on hard and expert are normal's, with a few more enemies who are all tougher. DIFFICULTY_TUNE set in at
  // full from the first waves, so the opening was the hardest part of a level and its last waves the easiest.
  const veteran = paced ? 1 : veteranFactor(n, difficulty, legacy)
  const army = paced ? armyOf(n, difficulty, rivals, veterans) : tune
  const density = (legacy ? LEGACY_OPENING.density[n - 1] : undefined) ?? LEVEL_TUNE[n - 1] ?? 1
  const tuneF = density * roadFactor(map) * veteran
  const airdrops = AIRDROP_LEVELS.has(n)
  const waves = buildWaves(n, FACTIONS[chapter.faction], bossPlan, map.lanes, rng, caveLanes, difficulty, spread, tuneF, airdrops, duels, army)
  if (!legacy) addReserves(waves, n, difficulty, map.lanes, army.count)
  if (antiSplash && n >= ENEMY_UNLOCK.absorbguard) {
    // Leave the opening, bosses and at least one regular wave between protected columns clear.
    // Allow one or two extra waves to establish single-target coverage on these maps.
    // Alternate the lead escort on roads where the first shielded charge overlaps the next rush.
    const reverseLead = tactics && [49, 60, 61, 67].includes(n)
    let next = n === 62 ? 5 : [39, 46, 63, 72, 78].includes(n) || (n === 67 && !tactics) ? 4 : 3
    let weaver = n >= ENEMY_UNLOCK.wardweaver && (n % 2 === 1) !== reverseLead
    for (const [i, wave] of waves.entries()) {
      if (i + 1 < next || !mixSplashCounters(wave, weaver, n < 49 ? 1 : n < 65 ? 2 : 3)) continue
      next = i + 1 + (n < ENEMY_UNLOCK.wardweaver ? 4 : n < 49 ? 3 : 2)
      if (n >= ENEMY_UNLOCK.wardweaver) weaver = !weaver
    }
  }
  if (tactics) addCampaignHordes(waves, n, map.lanes, army.count, marchTime)
  // Black Dragon's Den: the marshal escorts the shield column itself.
  // Spreading out its footmen leaves time to defend the wave-seven cave.
  if (reinforced && n === 71) waves[3].formation = 'escort'
  if (reinforced) reinforceBattle(waves, n, wave => {
    const front = wave.groups.filter(g => roleOf(g.kind) === 'heavy')
    return Math.max(0, ...front.map(g => g.delay)) + .5
  })
  const acts = staged ? actsOf(n, waves.length) : undefined
  if (acts) muster(waves, n, acts)
  else if (rivals) marshalRivals(waves, n)
  const hpMul = hpMultiplier(n) * veteran, bountyMul = (1 + .025 * (effective(n) - 1)) * tune.bounty
  // With acts the purse sets the size and the toughness of every wave.
  const near = acts && NEXT_TO[difficulty], beside = near && getLevel(n, near, legacy, antiSplash, tactics, duels, reinforced, paced, rivals, veterans, brisk).waves
  let purse = acts ? provision(waves, n, difficulty, acts, { hpMul, bountyMul, crowd: tuneF, lanes: map.lanes, brisk }, beside) : 0
  if (paced && !acts) {
    if (veterans) levy(waves, (brisk ? MASS : FIRST_MASS)[n - 1] ?? 1, tuneF, n, brisk)
    paceWaves(waves, n)
    if (brisk) purse = endow(waves, n, difficulty, { bountyMul, crowd: tuneF, lanes: map.lanes })
    const vigor = vigorOf(n, difficulty, veterans)
    if (vigor !== 1) waves.forEach((wave, i) => { wave.vigor = Math.round(climb(vigor, i + 1, count) * 1000) / 1000 })
  }
  const ground = roadFactor(map) / (1 + BOSS_LANE_TAX * (spread - 1))
  // A little more opening room before the crow swarm and the massed boar charge.
  const supplies = (tactics ? n === 47 ? 20 : n === 64 ? 40 : 0 : 0) + (duels ? ROAD_SUPPLIES[n] ?? 0 : 0)
  const level: LevelDef = {
    ...(legacy && { legacy: true }),
    antiSplash, tactics, duels, reinforced, paced, ...(rivals && { rivals, armies: acts ? [...new Set(acts.map(act => act.rival))] : armiesOf(n) }), ...(acts && { acts }), ...(veterans && { veterans }), ...(brisk && { brisk }),
    number: n,
    title: tx(`${chapter.name.zh} · ${stage.name.zh}`, `${chapter.name.en} · ${stage.name.en}`),
    difficulty,
    region,
    map,
    waves,
    gold: purse || Math.round((250 + 14 * Math.round(effective(n)) + (map.lanes - 1) * 80 + map.caves.length * 60 + supplies) * tune.gold / 5) * 5
      + (reinforced ? REINFORCEMENT_SUPPLIES[n] ?? 0 : 0),
    lives: tune.lives,
    towers: TOWER_ORDER.filter(k => TOWER_UNLOCK[k] <= n),
    hpMul,
    bossHpMul: veterans ? bossHealth(n, ground) : tuneF / (1 + BOSS_LANE_TAX * (spread - 1)),
    finalHpMul: legacy ? undefined : veterans ? lastStand(n) : duels ? DUEL_HEALTH[n] ?? FINALE[n] : FINALE[n],
    bountyMul,
    crowd: tuneF,
    dmgMul: tune.dmg,
    repairCost: Math.round((50 + 3.2 * effective(n)) / 5) * 5,
    tip: TIPS[n],
    story: siteFor(n).story,
    events,
    cameos: cameoWaves(waves.length),
    airdrops,
  }
  cache.set(key, level)
  return level
}

/** Exchange individual ground troops for counters without drawing random numbers, touching drilled
 * ranks or moving a single spawn. On crowded late waves, spread alternating counters along the file. */
export function mixSplashCounters(wave: WaveDef, weaver: boolean, limit: number): boolean {
  if (wave.boss || wave.elite) return false
  const candidates = wave.groups.filter(g => {
    const d = ENEMIES[g.kind]
    return g.count >= 2 && !g.drop && (g.ranks ?? 1) === 1 && !d.flying && !d.fuse && !d.boss
      && !isTiny(g.kind) && !(wave.formation === 'vanguard' && roleOf(g.kind) === 'heavy')
  })
  if (!candidates.length) return false
  // Prefer a column with similar durability and speed so the counter stays with its allies.
  const cost = (g: SpawnGroup) => Math.abs(THREAT[g.kind] - 4.5) + Math.abs(ENEMIES[g.kind].speed - 1)
  const file = candidates.reduce((a, b) => cost(b) < cost(a) ? b : a)
  const count = Math.min(limit, 1 + Math.floor(file.count / 12))
  const groups: SpawnGroup[] = []
  let start = 0
  for (let i = 1; i <= count; i++) {
    const slot = Math.floor(file.count * i / (count + 1))
    const kind = weaver ? 'wardweaver' : 'absorbguard'
    groups.push({ ...file, count: slot - start, delay: file.delay + start * file.gap })
    groups.push({ ...file, kind, count: 1, delay: file.delay + slot * file.gap })
    start = slot + 1
    weaver = !weaver
  }
  if (start < file.count) groups.push({ ...file, count: file.count - start, delay: file.delay + start * file.gap })
  wave.groups.splice(wave.groups.indexOf(file), 1, ...groups)
  return true
}

// Exchange a long, lone boss duel for two tactical problems. A short column in close ranks rewards splash;
// a second group arrives on the other lane during skill cooldowns. The escorts match the local enemy roster.
const FINALE: Record<number, number> = {
  1: .28, 2: .19, 3: .36, 4: .75, 5: .62, 6: .4, 8: .65, 9: .53, 10: .63, 12: .72, 13: .75, 14: .82, 15: .8, 16: .39,
  17: .78, 18: .5, 19: .83, 21: .4, 23: .76, 25: .47, 27: .7, 29: .66, 32: .65, 34: .68, 37: .69, 41: .75,
  43: .68, 49: .82, 52: .76, 53: .73, 55: .41, 64: .8, 67: .78, 75: .46,
}
// A few roads are sheltered enough that a hero alone can cover every approach. Commit fast scouts in a second push.
const SCOUTS: Record<number, [kind: string, count: number]> = {
  1: ['grunt', 10], 2: ['wolf', 14], 3: ['wolf', 8], 4: ['bat', 6],
  5: ['wolf', 12], 6: ['boarrider', 5], 8: ['crow', 29], 9: ['wolf', 20], 10: ['boarrider', 6],
  14: ['gargoyle', 6], 16: ['wolf', 24], 17: ['boarrider', 8], 18: ['crow', 48], 19: ['wolf', 24],
  23: ['spider', 14], 49: ['spider', 26], 55: ['crow', 75], 73: ['wraith', 28],
}
const EARLY_RANKS = [
  [0, 3, 6, 8, 12, 18],
  [0, 5, 10, 12, 15, 22],
  [0, 0, 12, 20, 20, 34],
]

function addReserves(waves: WaveDef[], n: number, difficulty: Difficulty, lanes: number, headcount: number) {
  const factor = difficulty === 'easy' ? .5 : headcount
  const size = (wave: WaveDef) => wave.groups.reduce((s, g) => s + g.count, 0)
  for (const [i, wave] of waves.entries()) {
    const w = i + 1
    if (w === 1) {
      if (n === 4) wave.groups.push({ kind: 'grunt', count: Math.round(4 * factor), gap: .4, delay: 3, path: 1 })
      continue
    }
    const final = w === waves.length
    const count = EARLY_RANKS[n - 1]?.[i] ?? (n <= 10 && wave.boss ? 30
      : final && FINALE[n] ? Math.min(96, 20 + n * 2) : 0)
    const scout = SCOUTS[n]
    const rear = (kind: string, amount: number, at: number, path: number, ranks: number) => {
      const count = Math.round(amount * factor)
      const heavy = wave.groups.filter(g => roleOf(g.kind) === 'heavy' && !ENEMIES[g.kind].boss)
      const delay = Math.max(at, ...heavy.map(g => g.delay + .4))
      const gap = Math.min(ranks === 1 ? .38 : .65, (marchTime(w) - delay) / Math.ceil(count / ranks))
      if (gap >= MIN_GAP) wave.groups.push({ kind, count, ranks, path, delay, gap })
    }
    if (count) rear(n <= 2 ? 'grunt' : n < 11 ? 'rat' : n < 18 ? 'scarab' : 'gremlin', count, final ? 6 : 3, w % lanes, n <= 2 ? 3 : 5)
    if (scout && (final || w === 4 || w === 8))
      rear(scout[0], scout[1], final ? marchTime(w) - 6 : 9, (w + 1) % lanes, n === 1 ? 3 : 2)
    if (n === 9 && w === 3) rear('wolf', 12, 12, 0, 1)
    if (size(wave) === size(waves[i - 1])) {
      const group = wave.groups.find(g => {
        const d = ENEMIES[g.kind]
        return !d.boss && !d.heal && !d.summon && !d.disable && !g.drop
      })
      if (group) group.count++
    }
  }
}

/** Free play: any campaign map with every tower. */
export function freePlayLevel(n: number, difficulty: Difficulty = 'normal'): LevelDef {
  const base = getLevel(n, difficulty)
  return { ...base, towers: [...TOWER_ORDER], gold: base.gold + 200 }
}
