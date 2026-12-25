import { ENEMIES } from './enemies'
import { deployBosses, greats, minis } from './endlessBosses'
import { CHAPTER_SIZE, CHAPTERS } from './chapters'
import { deployOrders, endlessHealth } from './endlessArmies'
import { reinforceEndless } from './reinforcements'
import { addEndlessHorde } from './hordeWaves'
import { chapterScenery, DIFFICULTIES, laneSpread, LEVEL_COUNT, mixSplashCounters, roadFactor } from './levels'
import { buildMap, seeded, TEMPLATE_PATHS } from './maps'
import { paceWaves } from './pacing'
import { endlessCompany, enlist } from './rivalWaves'
import { TOWER_ORDER } from './towers'
import { endlessWonder } from './wonders'
import { tx, type Biome, type Difficulty, type EndlessOptions, type LevelDef, type SpawnGroup, type Text, type WaveDef } from './types'

export type { EndlessOptions } from './types'
export const ENDLESS_BIOMES: Record<Biome, Text> = {
  meadow: tx('草原', 'Meadow'), snow: tx('雪山', 'Snowfields'), desert: tx('沙漠', 'Desert'), swamp: tx('沼泽', 'Marsh'),
  volcano: tx('火山', 'Volcano'), crystal: tx('水晶谷', 'Crystal Vale'), storm: tx('风暴海岸', 'Storm Coast'), shadow: tx('暗影之地', 'Shadowlands'),
}

// One run has one battlefield. Its chapter supplies only the scenery, never the campaign's power or unlocks.
const BASE_LEVEL = 10
const pick = <T>(rng: () => number, values: T[]) => values[Math.floor(rng() * values.length)]

export function endlessLevel(options: EndlessOptions, difficulty: Difficulty = 'normal', antiSplash = true, tactics = antiSplash, duels = tactics, reinforced = duels, formations = reinforced, bossTeams = formations, paced = bossTeams, rivals = paced, veterans = rivals): LevelDef {
  const rng = seeded(options.seed)
  const biome = options.biome === 'random' ? pick(rng, Object.keys(ENDLESS_BIOMES) as Biome[]) : options.biome
  const region = pick(rng, CHAPTERS.flatMap((ch, i) => ch.biome === biome ? [i] : []))
  const site = region * CHAPTER_SIZE + 1 + Math.floor(rng() * CHAPTER_SIZE)
  const template = pick(rng, TEMPLATE_PATHS.flatMap((n, i) => options.lanes === 'random' || options.lanes === n ? [i] : []))
  const lanes = TEMPLATE_PATHS[template]
  const map = buildMap({
    level: BASE_LEVEL, template, mirrorX: rng() < .5, mirrorZ: rng() < .5, pads: 13 + lanes * 2,
    seed: Math.floor(rng() * 0x100000000), wonder: rivals ? endlessWonder(options.seed) : undefined, ...chapterScenery(site),
  })
  // Short routes give towers less firing time. Split routes also leave fewer guns trained on each boss.
  const exposure = roadFactor(map) / Math.sqrt(laneSpread(map))
  const tune = DIFFICULTIES[difficulty]
  const name = ENDLESS_BIOMES[biome]
  const waves = Array.from({ length: 10 }, (_, i) => endlessWave(options.seed, lanes, difficulty, i + 1, antiSplash, tactics, reinforced, formations, bossTeams))
  // By the eleventh wave every kind of company has marched, and mixed columns take over.
  if (paced) paceWaves(waves, LEVEL_COUNT, false)
  return {
    endless: { ...options }, number: BASE_LEVEL, region, difficulty, map, antiSplash, tactics, duels, reinforced, formations, bossTeams, paced, ...(rivals && { rivals }), ...(veterans && { veterans }),
    title: tx(`无尽模式 · ${name.zh}`, `Endless · ${name.en}`),
    story: bossTeams ? tx('每 5 波迎战首领，每 10 波迎战大首领，每 25 波迎战章节首领。第 30 波起提防首领联手。',
      'Bosses every 5 waves, great bosses every 10 and chapter bosses every 25. Watch for linked bosses from wave 30.') : tx('每 5 波迎战首领，每 10 波迎战大首领。第 21 波起有协同进攻，第 51 波起提防空降。',
      'Bosses every 5 waves, great bosses every 10. Watch for coordinated attacks from wave 21 and drops from wave 51.'),
    waves,
    gold: Math.round((450 + 95 * (lanes - 1)) * tune.gold / 5) * 5, lives: tune.lives, towers: [...TOWER_ORDER],
    hpMul: tune.hp * (.6 + .32 * exposure), bossHpMul: .75 + .16 * exposure, dmgMul: tune.dmg,
    bountyMul: tune.bounty, crowd: 1, repairCost: 80, events: [], cameos: [], airdrops: formations,
  }
}

// The first five waves teach the threats. Later formations introduce a specialist behind the front ranks.
type Company = [theme: string, front: string, body: string, specialist?: string]
const OPENING: Company[] = [
  ['opener', 'grunt', 'pikeling'], ['second', 'grunt', 'wolf'], ['legion', 'orc', 'legionary'],
  ['air', 'grunt', 'bat'], ['warband', 'orc', 'pikeling'],
]
const COMPANIES: Company[] = [
  ['rush', 'wolf', 'grunt', 'spider'], ['armored', 'orc', 'legionary', 'knight'],
  ['drums', 'skeleton', 'terracotta', 'drummer'], ['air', 'orc', 'bat', 'gargoyle'],
  ['siege', 'orc', 'grunt', 'crossbow'], ['arcane', 'wraith', 'skeleton', 'shaman'],
  ['undying', 'troll', 'skeleton', 'bloodlord'], ['air', 'gargoyle', 'bat', 'wyvern'],
  ['siege', 'knight', 'legionary', 'hurler'], ['warband', 'boarrider', 'orc', 'medic'],
  ['arcane', 'wraith', 'terracotta', 'warlock'], ['armored', 'knight', 'skeleton', 'golem'],
]

/** One-based, random-access waves. Previewing a wave cannot perturb combat or later spawns. */
export function endlessWave(seed: number, lanes: number, difficulty: Difficulty, wave: number, antiSplash = true, tactics = antiSplash, reinforced = tactics, formations = reinforced, bossTeams = formations, rivals = false): WaveDef {
  const rng = seeded(seed ^ Math.imul(wave, 0x9e3779b1))
  const boss = wave % 10 === 0 ? 2 : wave % 5 === 0 ? 1 : undefined
  // Unlock one heavier company per wave after the first great boss.
  const available = Math.min(COMPANIES.length, 6 + Math.max(0, wave - 10))
  const [theme, front, body, specialist] = OPENING[wave - 1] ?? COMPANIES[Math.floor(rng() * available)]
  const troops = Math.round((8 + 1.8 * wave) * DIFFICULTIES[difficulty].count) - (boss ? 1 : 0)
  const mixed = formations && wave > 10
  // Limit high-variance air and siege columns. Spend the rest of their slots
  // on infantry, then let the coordinated groups bring the specialists.
  const escorts = specialist ? mixed ? 1 + Math.floor(wave / 21) : Math.ceil(troops * Math.min(.2, wave * .009)) : 0
  const vanguard = Math.floor((troops - escorts) * (mixed ? .16 : .38))
  const groups: SpawnGroup[] = []
  const lead = Math.floor(rng() * lanes)
  const column = (kind: string, total: number, delay: number) => {
    const ranks = ['pikeling', 'legionary', 'terracotta'].includes(kind) ? 3 : 1
    for (let i = 0; i < lanes; i++) {
      const count = Math.ceil((total - i) / lanes)
      if (count <= 0) break
      const gap = Math.max(.32, Math.min(1.35, 13 * ranks / count))
      groups.push({ kind, count, gap, ranks, delay: delay + i * .4, path: (lead + i) % lanes })
    }
  }
  column(front, vanguard, 0)
  const remaining = troops - vanguard - escorts
  if (mixed) {
    const core = Math.floor(remaining * .36)
    const reserve = Math.floor((remaining - core) * .5)
    column(body, core, 2.8)
    column(['grunt','skeleton','legionary'][(lead + wave) % 3], reserve, 5.6)
    column(['terracotta','orc','grunt','legionary'][((seed >>> 0) + wave) % 4], remaining - core - reserve, 9)
  } else column(body, remaining, 2.8)
  if (specialist) column(specialist, escorts, 1.5)
  if (boss) groups.push({ kind: pick(rng, boss === 2 ? greats : minis), count: 1, delay: 2, gap: 1, path: lead })
  const n = wave - 1
  const def: WaveDef = { theme, groups, boss, hp: formations ? endlessHealth(wave) : 1 + .04 * n + .003 * n * n }
  if (antiSplash && wave >= 12 && (wave % 5 === 2 || (wave >= 24 && wave % 5 === 4))) {
    mixSplashCounters(def, wave % 5 === 4, wave < 32 ? 1 : wave < 52 ? 2 : 3)
  }
  if (rivals && !boss) for (const kind of endlessCompany(seed, wave)) enlist(def, kind, ENEMIES[kind].flying ? .16 : Math.min(.4, .22 + wave * .003))
  if (tactics) addEndlessHorde(def, wave, lanes, lead, DIFFICULTIES[difficulty].count)
  if (formations && wave >= 21) deployOrders(def, wave, seed, lanes, lead, DIFFICULTIES[difficulty].count)
  else if (reinforced) reinforceEndless(def, wave, lead)
  if (bossTeams && boss && wave >= 25) deployBosses(def, wave, seed, lanes)
  return def
}
