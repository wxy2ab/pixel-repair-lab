// The engine has a seeded RNG, projectile references and delayed effects held in closures. Replaying just the
// successful player/bot commands on the original fixed ticks reconstructs all three, even mid-attack.
import { Engine, STEP, type EngineOptions, type Phase } from './engine'
import { BattleRecord } from './achievements'
import { ENDLESS_BIOMES, endlessLevel } from './endless'
import { BARRIERS, HERO_ORDER, HERO_SKILLS, type HeroId } from './hero'
import { DIFFICULTY_ORDER, getLevel, LEVEL_COUNT } from './levels'
import { QUESTS, questLevel } from './quests'
import { TECH, TECH_MAX } from './tech'
import { TOWERS, TOWER_ORDER } from './towers'
import type { Difficulty, EndlessOptions, LevelDef } from './types'

const finite = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const index = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const name = (v: unknown): v is string => typeof v === 'string' && v.length <= 80
const keyOf = (table: object) => (v: unknown) => name(v) && Object.hasOwn(table, v)
const towerList = (v: unknown) => Array.isArray(v) && v.length <= TOWER_ORDER.length && v.every(k => TOWER_ORDER.includes(k))
const skill = keyOf(HERO_SKILLS)

// The same allowlist drives input capture and playback. Never resolve arbitrary method names from a save.
const inputs = {
  callWave: [], setTowersOff: [towerList], build: [index, keyOf(TOWERS)], repairPad: [index],
  upgradeCastle: [], upgrade: [index], chooseSpec: [index, name], upgradeSkill: [index, name], sell: [index], refit: [index, keyOf(TOWERS)], warOrder: [keyOf(TOWERS)], setRally: [index, finite, finite],
  moveHero: [finite, finite], grant: [index], harvestNode: [index], tapPad: [index], clearSeal: [index],
  orderBarrier: [keyOf(BARRIERS), finite, finite], upgradeHeroSkill: [skill], castSkill: [skill, finite, finite], useWonder: [index, index],
} satisfies Partial<Record<keyof Engine, ((v: unknown) => boolean)[]>>
type Command = keyof typeof inputs
type Action = [tick: number, command: Command, ...args: unknown[]] | [tick: number, command: 'walk', dx: number, dz: number, count: number]

export interface Checkpoint {
  version: 1
  /** Earlier saves have neither a balance revision nor an achievement run ID. */
  rules?: 2 | 3 | 4 | 5
  runId?: string
  level: number
  difficulty: Difficulty
  endless?: EndlessOptions
  questId?: string
  questMap?: LevelDef['questMap']
  reinforced?: true
  formations?: true
  bossTeams?: true
  paced?: true
  rivals?: true
  /** With it a late campaign battle has its acts as well. */
  veterans?: true
  brisk?: true
  seed: number
  options: EngineOptions
  actions: Action[]
  heroId: HeroId
  phase: Phase
  wave: number
  time: number
  gold: number
  lives: number
}

const tickAt = (time: number) => Math.round(time / STEP)
const lastTick = (a: Action) => a[1] === 'walk' ? a[0] + a[4] - 1 : a[0]

// Match the keyboard steering in HeroTowers.walk exactly. Pointer clicks keep their original world coordinates.
function walkPoint(engine: Engine, dx: number, dz: number) {
  const u = engine.hero.unit, length = Math.hypot(dx, dz)
  return { x: u.x + dx / length * 1.4, z: u.z + dz / length * 1.4 }
}

export class CheckpointEngine extends Engine {
  private readonly actions: Action[] = []
  private readonly options: EngineOptions

  constructor(def: LevelDef, private readonly seed = 1, opts: EngineOptions = {}) {
    const options = structuredClone(opts)
    super(def, seed, options)
    this.options = options
    // Harvesting and ordering a wall also call moveHero. Record only the outer command, once it succeeds.
    let nested = false
    for (const cmd of Object.keys(inputs) as Command[]) {
      const run = this[cmd]
      Object.defineProperty(this, cmd, { value: (...args: unknown[]) => {
        if (nested) return Reflect.apply(run, this, args)
        nested = true
        try {
          const result = Reflect.apply(run, this, args)
          if (result === true || result === null) {
            if (cmd === 'setTowersOff') args[0] = [...args[0] as string[]]
            const tick = tickAt(this.time)
            if (cmd !== 'moveHero' || !this.recordWalk(tick, args)) this.actions.push([tick, cmd, ...args])
          }
          return result
        } finally { nested = false }
      } })
    }
  }

  /** One held key would otherwise add 30 pairs of floating-point coordinates per second to local storage. */
  private recordWalk(tick: number, [x, z]: unknown[]) {
    if (typeof x !== 'number' || typeof z !== 'number') return false
    const u = this.hero.unit, dx = Math.sign(x - u.x), dz = Math.sign(z - u.z)
    if (!dx && !dz) return false
    const point = walkPoint(this, dx, dz)
    if (point.x !== x || point.z !== z) return false
    const prev = this.actions.at(-1)
    if (prev?.[1] === 'walk' && prev[2] === dx && prev[3] === dz && lastTick(prev) + 1 === tick) prev[4]++
    else this.actions.push([tick, 'walk', dx, dz, 1])
    return true
  }

  checkpoint(): Checkpoint {
    return {
      reinforced: this.level.reinforced || undefined,
      formations: this.level.formations || undefined,
      bossTeams: this.level.bossTeams || undefined,
      paced: this.level.paced || undefined,
      rivals: this.level.rivals || undefined,
      veterans: this.level.veterans || undefined,
      brisk: this.level.brisk || undefined,
      version: 1, level: this.n, difficulty: this.level.difficulty, questId: this.level.questId, questMap: this.level.questMap,
      rules: this.level.legacy ? undefined : this.classicTowers ? 2 : this.level.duels ? 5 : this.level.tactics ? 4 : 3, runId: this.record?.id,
      endless: this.level.endless && { ...this.level.endless },
      seed: this.seed, options: structuredClone(this.options), actions: structuredClone(this.actions),
      heroId: this.hero.id, phase: this.phase, wave: this.wave, time: this.time, gold: this.gold, lives: this.lives,
    }
  }
}

export function saveCheckpoint(engine: Engine): Checkpoint {
  if (!(engine instanceof CheckpointEngine)) throw new TypeError('This battle has no input history')
  return engine.checkpoint()
}

function validOptions(opts: EngineOptions) {
  if (!opts || typeof opts !== 'object' || Array.isArray(opts)) return false
  const { hero, tech, towersOff } = opts
  if (hero !== undefined) {
    if (!hero || !HERO_ORDER.includes(hero.id) || !finite(hero.xp) || hero.xp < 0 || (hero.xpBoost !== undefined && !finite(hero.xpBoost))) return false
    if (hero.ranks !== undefined && (!hero.ranks || typeof hero.ranks !== 'object' || Array.isArray(hero.ranks)
      || Object.entries(hero.ranks).some(([key, rank]) => !skill(key) || !index(rank)))) return false
  }
  if (tech !== undefined && (!tech || typeof tech !== 'object' || Array.isArray(tech)
    || Object.entries(tech).some(([key, rank]) => !Object.hasOwn(TECH, key) || !index(rank) || rank > TECH_MAX))) return false
  return towersOff === undefined || towerList(towersOff)
}

function validAction(action: Action, previous: number, end: number) {
  if (!Array.isArray(action)) return false
  const tick = action[0]
  if (!index(tick) || tick < previous || tick > end) return false
  if (action[1] === 'walk') {
    const [, , dx, dz, count] = action
    return action.length === 5 && [-1, 0, 1].includes(dx) && [-1, 0, 1].includes(dz) && !!(dx || dz)
      && index(count) && count > 0 && lastTick(action) <= end
  }
  const [, cmd, ...args] = action
  if (typeof cmd !== 'string' || !Object.hasOwn(inputs, cmd)) return false
  const checks = inputs[cmd]
  if (cmd === 'grant' && !args.length) return true
  if (cmd === 'castSkill' && args.length === 1) return skill(args[0])
  return args.length === checks.length && checks.every((valid, i) => valid(args[i]))
}

/** Check the input before using a save to generate a map. Bound replay work if a file has been corrupted. */
export function isCheckpoint(data: unknown): data is Checkpoint {
  const c = data as Checkpoint
  if (!c || c.version !== 1 || !index(c.level) || c.level < 1 || c.level > LEVEL_COUNT || !DIFFICULTY_ORDER.includes(c.difficulty)
    || (c.rules !== undefined && c.rules !== 2 && c.rules !== 3 && c.rules !== 4 && c.rules !== 5) || (c.runId !== undefined && (!name(c.runId) || !c.runId.length))
    || !Number.isSafeInteger(c.seed) || !validOptions(c.options) || c.heroId !== (c.options.hero?.id ?? 'knight')
    || !index(c.wave) || c.phase !== (c.wave ? 'play' : 'prep') || !finite(c.gold) || !index(c.lives) || !c.lives
    || !finite(c.time) || c.time < 0 || c.time > 86400
    || !Array.isArray(c.actions) || c.actions.length > 200000) return false
  const run = c.endless
  if (c.reinforced !== undefined && (c.reinforced !== true || c.rules !== 5)) return false
  if (c.paced !== undefined && (c.paced !== true || !c.reinforced)) return false
  if (c.rivals !== undefined && (c.rivals !== true || !c.paced || c.questId !== undefined)) return false
  if (c.veterans !== undefined && (c.veterans !== true || !c.paced)) return false
  if (c.brisk !== undefined && (c.brisk !== true || !c.veterans || c.questId !== undefined || run !== undefined)) return false
  if (c.bossTeams !== undefined && (c.bossTeams !== true || !c.formations || c.rules !== 5)) return false
  if (c.formations !== undefined && (c.formations !== true || !run || !c.reinforced)) return false
  if (c.questMap !== undefined && (c.questMap !== 2 || c.rules !== 5 || !c.questId)) return false
  if (c.questId !== undefined) {
    const quest = QUESTS.find(q => q.id === c.questId)
    if (run !== undefined || !quest || c.difficulty !== quest.difficulty || c.level !== quest.unlock) return false
  }
  if (run !== undefined && (!run || !Number.isSafeInteger(run.seed) || !['random', 1, 2, 3, 4].includes(run.lanes)
    || (run.biome !== 'random' && !keyOf(ENDLESS_BIOMES)(run.biome)))) return false
  const end = tickAt(c.time)
  for (let i = 0; i < c.actions.length; i++) {
    if (!validAction(c.actions[i], i ? lastTick(c.actions[i - 1]) : 0, end)) return false
  }
  return true
}

/** Spawn lists, officer placement and tower rules must come from the same revision. */
export function checkpointLevel(c: Checkpoint): LevelDef {
  const legacy = c.rules === undefined
  const duels = c.rules === 5
  const tactics = duels || c.rules === 4
  const counters = tactics || c.rules === 3
  if (c.questId) return questLevel(QUESTS.find(q => q.id === c.questId)!, legacy, counters, tactics, duels, c.questMap === 2, !!c.reinforced, !!c.paced, !!c.veterans)
  if (c.endless) {
    const level = endlessLevel(c.endless, c.difficulty, counters, tactics, duels, !!c.reinforced, !!c.formations, !!c.bossTeams, !!c.paced, !!c.rivals, !!c.veterans)
    return legacy ? { ...level, legacy: true } : level
  }
  return getLevel(c.level, c.difficulty, legacy, counters, tactics, duels, !!c.reinforced, !!c.paced, !!c.rivals, !!c.veterans, !!c.brisk)
}

/** Only live battles can be resumed. Reject incompatible or corrupt saves instead of silently starting over.
 * The last waves of a long battle take seconds to get back to, so this hands back control after every second of battle:
 * a page can do a little at a time and show the wave it has reached. */
export function* replayCheckpoint(def: LevelDef, c: unknown): Generator<{ wave: number; part: number }, CheckpointEngine | null, void> {
  if (!isCheckpoint(c) || c.level !== def.number || c.difficulty !== def.difficulty || c.questId !== def.questId
    || c.endless?.seed !== def.endless?.seed || c.endless?.biome !== def.endless?.biome || c.endless?.lanes !== def.endless?.lanes) return null
  const end = tickAt(c.time)
  const revision = def.legacy ? undefined : def.antiSplash === false ? 2 : def.duels ? 5 : def.tactics ? 4 : 3
  if (revision !== c.rules || def.questMap !== c.questMap || !!def.reinforced !== !!c.reinforced || !!def.formations !== !!c.formations || !!def.bossTeams !== !!c.bossTeams
    || !!def.paced !== !!c.paced || !!def.rivals !== !!c.rivals || !!def.veterans !== !!c.veterans || !!def.brisk !== !!c.brisk) def = checkpointLevel(c)
  const engine = new CheckpointEngine(def, c.seed, c.options)
  // Replay the entire old battle on the first load too. Otherwise its earlier casts and deaths
  // are invisible to victory conditions, and old kills only appear after saving and loading again.
  if (c.runId || c.rules === undefined) {
    const runId = c.runId ?? `legacy-${c.level}-${c.seed}-${end}-${c.actions.length}`
    engine.record = new BattleRecord(engine, runId)
  }
  let pos = 0
  for (let tick = 0; tick <= end; tick++) {
    while (pos < c.actions.length && c.actions[pos][0] <= tick) {
      const action = c.actions[pos]
      if (action[1] === 'walk') {
        const { x, z } = walkPoint(engine, action[2], action[3])
        if (!engine.moveHero(x, z)) return null
        if (lastTick(action) > tick) break
      } else {
        const [, cmd, ...args] = action
        const result = Reflect.apply(engine[cmd], engine, args)
        if (result !== true && result !== null) return null
      }
      pos++
    }
    if (tick < end) engine.step()
    if (engine.phase === 'lost' || engine.phase === 'won') return null
    engine.events.length = 0 // Don't replay the old battle's sounds and particles when unpausing.
    if (tick % 30 === 0) yield { wave: engine.wave, part: tick / Math.max(1, end) }
  }
  return engine.phase === c.phase && engine.time === c.time && engine.hero.id === c.heroId && engine.wave === c.wave
    && engine.gold === c.gold && engine.lives === c.lives ? engine : null
}

/** The same in one go. */
export function restoreCheckpoint(def: LevelDef, c: unknown): CheckpointEngine | null {
  const replay = replayCheckpoint(def, c)
  for (;;) {
    const step = replay.next()
    if (step.done) return step.value
  }
}
