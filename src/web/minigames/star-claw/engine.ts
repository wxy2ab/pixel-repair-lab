// The battle itself: a fixed-step, seeded simulation with no drawing and no DOM, so the screen, the opponent and the
// balance checks all run the same rules. The troops live in `crowd.ts`, the places around the battlefield in `contest.ts`.
import { baseMods, buildById, coreForLevel, CORE_COST, CORE_HP, CORE_INCOME, DEARER, LEVEL_HP, LEVEL_OUTPUT, MAX_CORE, MAX_LEVEL, powerOf, raceById, RANK_DAMAGE, researchById, squadAt, tacticById, TOWER_POWER, unitById, unitIndex, UNITS, upgradeCost } from './content'
import { Contest, type Site } from './contest'
import { Crowd, flies, FLY, FRONT, gunNumber, GUNS, HOLD, kindle, MUSTER, RAID, SIDE_CAP, STEP } from './crowd'
import { seeded, type Dice } from './dice'
import { Sky } from './sky'
import { buildField, H, W, type Field } from './maps'
import { canPlace, settle, suggest, type Snag } from './placement'
import { AEGIS, ARSENAL, GATE, ORE, RING, SALVAGE, SOLID, TURRET, TURRET_POWER, WELL } from './sites'
import { NEUTRAL, type BattleConfig, type BuildDef, type Colossus, type Feature, type Mission, type Gun, type Mods, type Owner, type RaceDef, type ResearchDef, type Side, type SideSetup, type TacticDef, type UnitDef } from './types'

export { SIDE_CAP, STEP }
/** Crystals for a defeated rifleman. */
const BOUNTY = .3
/** Within this many metres of the own core its shield takes part of the harm, so a losing side can rally: the share that gets
 * through at the start and when the storm sets in, which then wears the shield down for good. */
const HOME = 42, SHIELD = [.45, .8] as const
/** Towers aim better the closer the enemy is: from this distance on, up to this much more, in metres. */
const SURE = { far: 90, near: 45, more: .8 }
/** Untouched for this long, buildings mend themselves. */
const REST = 7, MENDING = .011
/** The last resort charges from the first second and takes this long; it opens when fewer than `share` of all troops are left. */
export const PERIL = { after: 180, share: .24, foes: 40, linger: 8 } as const

export type StructKind = 'core' | 'camp' | 'tower' | 'hall' | 'turret'
/** Something solid that troops walk around: a building, or the middle of a place. */
export interface Obstacle { x: number; y: number; r: number; side: number; kind: StructKind | 'site' }
export interface Struct {
  id: number; side: Owner; kind: StructKind; def?: BuildDef; level: number
  hp: number; max: number; x: number; y: number; r: number; alive: boolean
  /** Number of its gun, -1 without one. */
  gun: number
  /** Progress towards the next squad or shot, in seconds. */
  clock: number
  born: number; hurtAt: number; firedAt: number
  /** Works for the places around the battlefield only. */
  special: boolean
  project?: { id: string; left: number; total: number }
  invested: number
  /** Parts of soldiers saved up for the next squad of each kind. */
  carry: [number, number]
  /** Squads sent so far; for a turret, its place on the ring. */
  batch: number
  /** Place a turret belongs to. */
  site: number
  /** Where a tower is aiming, and until when it sticks to that. */
  aimX: number; aimY: number; aimAt: number
  /** How many beams have met on it lately, and when that was counted. */
  lit: number; litAt: number
}
export interface SideState {
  side: Side; race: RaceDef; gold: number; eco: number; core: Struct; mods: Mods
  done: Set<string>
  /** 0 to 1 per tactic. */
  tactics: { def: TacticDef; charge: number }[]
  frenzyUntil: number; frenzyBy: number; pulseUntil: number; pulseBy: number
  /** What captured places add: to damage and range, to the prize for a defeated enemy, and the share of all harm their shield takes. */
  edge: number; sightline: number; scrap: number; cover: number
  /** Buildings that stood before the first second. */
  given: number
  /** Whether the gift of its race works. Off for checks that compare the troops alone. */
  gifted: boolean
  /** What it brought along: strength of its troops by armour, of its gift, and the share of harm its troops shrug off. */
  arms: readonly [light: number, heavy: number, air: number]; zeal: number; ward: number
  /** The whole front fires one more round in this step. */
  salvo: boolean; volleyAt: number
  /** Strength gathered in eggs. */
  eggs: number
  /** How much a gift that has no clock of its own has been doing lately, from 0 to 1. */
  heat: number
  perilUntil: number; spent: boolean
  count: number; power: number
  /** `camps` lists every camp ever put up, `raised` counts how often one of them was upgraded. */
  stats: { made: number; lost: number; razed: number; ruined: number; earned: number; spent: number; tactics: number; taken: number; lostSites: number; camps: string[]; raised: number }
}
export interface Pool { x: number; y: number; r: number; side: number; duty: number; post: number; dps: number; until: number }
export type FxKind = 'die' | 'raze' | 'build' | 'upgrade' | 'sell' | 'learn' | 'squad' | 'gold' | 'cast' | 'volley' | 'hatch' | 'resort' | 'chest' | 'strike'
  | 'raid' | 'march' | 'beaten' | 'hunt' | 'siteup' | 'capture' | 'sally' | 'gift' | 'gate' | 'tower' | 'omen' | 'crate'
export interface Fx { k: FxKind; x: number; y: number; side: number; a: number; b: number; id: string; n: number }
export type Refusal = 'over' | 'unknown' | 'closed' | 'gold' | 'core' | 'after' | 'limit' | 'max' | 'busy' | 'done' | 'full' | 'cooling' | 'calm' | 'spent' | 'nobody' | 'owned' | 'foreign' | Snag
export type Outcome = null | Refusal
/** What the last resort does to every enemy at the front: a share of the harm it is listed with, and of the victim's full health. */
export const DESPAIR = { flat: .35, share: .45 } as const
/** Help from above comes as a rain of blows. Each does this share of the listed harm to troops and to buildings. */
export const RAIN = { blows: 11, troops: .42, buildings: 1.6 } as const
/** How much harder the gun of a core hits with every level. */
export const CORE_GUN = .16

const BLOCK = 8, BW = Math.ceil(W / BLOCK), BH = Math.ceil(H / BLOCK)

export class Battle {
  readonly field: Field
  readonly random: Dice
  readonly crowd: Crowd
  readonly contest: Contest
  readonly sky: Sky
  time = 0
  ticks = 0
  winner: Side | null = null
  structs: Struct[] = []
  readonly sides: [SideState, SideState]
  pools: Pool[] = []
  /** Strikes from above that still have to come down. */
  private falling: { at: number; x: number; y: number; r: number; damage: number; raze: number; side: Owner; id: string }[] = []
  /** Things worth drawing since the last look. Off for headless runs. */
  fx: Fx[] = []
  drawing = false
  /** Where the two armies meet, from 0 at the first core to 1 at the second one. */
  front = .5
  private guard: number = SHIELD[0]
  private readonly byId = new Map<number, Struct>()
  private blocks: Obstacle[][] = []
  private foes: [Struct[], Struct[]] = [[], []]
  private nextId = 1
  /** Seconds of its mission the first side has behind it. */
  mission = 0
  /** When the great machine fires next, and how far along that is, from 0 to 1. */
  colossus = 0

  constructor(readonly config: BattleConfig, readonly seed: number) {
    this.random = seeded(seed)
    const field = buildField(config.map, config.layout)
    this.field = config.barren ? { ...field, spots: [] } : field
    this.crowd = new Crowd(this)
    this.sides = [this.enlist(0, config.sides[0]), this.enlist(1, config.sides[1])]
    this.sky = new Sky(this, seed)
    this.contest = new Contest(this)
    this.contest.populate()
    this.survey()
    for (const own of this.sides) for (const { role, level, special } of config.sides[own.side].ready ?? []) {
      const def = own.race.builds.find(b => b.role === role)!, spot = suggest(this, own.side, def)
      if (spot) { this.place(own.side, def, spot[0], spot[1], level).special = !!special; own.given++ }
    }
  }
  /** Whether this battle does without something. */
  lacks(feature: Feature) { return !!this.config.closed?.includes(feature) }
  private enlist(side: Side, setup: SideSetup): SideState {
    const [x, y] = this.field.cores[side], level = setup.core ?? 1, race = raceById.get(setup.race)!
    const core = this.add({ side, kind: 'core', x, y, r: 4.6, hp: CORE_HP[level - 1] * (setup.hull ?? 1), level, gun: gunNumber(race.core.gun) })
    core.hp *= setup.wear ?? 1
    const mods = baseMods()
    for (const [key, value] of Object.entries(setup.mods ?? {}) as [keyof Mods, number][]) mods[key] = Math.max(.1, mods[key] + value)
    return { side, race, gold: setup.gold, eco: setup.eco, core, mods, done: new Set(), tactics: race.tactics.filter(def => !this.lacks(def.effect)).map(def => ({ def, charge: setup.charge ?? .35 })),
      frenzyUntil: -1, frenzyBy: 0, pulseUntil: -1, pulseBy: 0, edge: 0, sightline: 0, scrap: 0, cover: 0, given: 0, gifted: true, arms: setup.arms ?? [1, 1, 1], zeal: setup.zeal ?? 1, ward: setup.ward ?? 0, salvo: false, volleyAt: race.gift.kind === 'volley' ? race.gift.every : 0, eggs: 0, heat: 0, perilUntil: -1, spent: false, count: 0, power: 0,
      stats: { made: 0, lost: 0, razed: 0, ruined: 0, earned: 0, spent: 0, tactics: 0, taken: 0, lostSites: 0, camps: [], raised: 0 } }
  }
  private add(part: Pick<Struct, 'side' | 'kind' | 'x' | 'y' | 'r' | 'hp'> & Partial<Struct>): Struct {
    const struct: Struct = { level: 1, clock: 0, born: this.time, hurtAt: -99, firedAt: -99, special: false, invested: 0, carry: [0, 0], batch: 0, site: -1, aimX: 0, aimY: 0, aimAt: -1, lit: 0, litAt: 0, alive: true, gun: -1, max: part.hp, ...part, id: this.nextId++ }
    this.structs.push(struct); this.byId.set(struct.id, struct)
    return struct
  }
  /** Lists what stands where, whenever a building comes or goes. */
  private survey() {
    this.blocks = Array.from({ length: BW * BH }, () => [])
    for (const s of [...this.structs, ...this.field.spots.map(({ x, y }): Obstacle => ({ x, y, r: SOLID, side: -1, kind: 'site' }))]) {
      const far = s.r + 3
      for (let by = Math.max(0, Math.floor((s.y - far) / BLOCK)); by <= Math.min(BH - 1, Math.floor((s.y + far) / BLOCK)); by++) for (let bx = Math.max(0, Math.floor((s.x - far) / BLOCK)); bx <= Math.min(BW - 1, Math.floor((s.x + far) / BLOCK)); bx++) this.blocks[by * BW + bx].push(s)
    }
    this.foes = [this.structs.filter(s => s.side === 1 && s.kind !== 'turret'), this.structs.filter(s => s.side === 0 && s.kind !== 'turret')]
  }
  structById(id: number) { return this.byId.get(id) }
  structsNear(x: number, y: number) { return this.blocks[Math.max(0, Math.min(BH - 1, (y / BLOCK) | 0)) * BW + Math.max(0, Math.min(BW - 1, (x / BLOCK) | 0))] }
  /** Distance from a point to the edge of a building. */
  gap(s: Struct, x: number, y: number) { return Math.sqrt((s.x - x) ** 2 + (s.y - y) ** 2) - s.r }
  /** The closest building a body with this duty may attack. */
  nearestStruct(side: number, duty: number, post: number, x: number, y: number, reach: number): Struct | undefined {
    if (side === NEUTRAL || duty === HOLD) return
    let best: Struct | undefined, near = reach
    for (const s of duty === RAID ? this.contest.sites[post]?.turrets ?? [] : this.foes[side]) {
      if (!s.alive || s.side === side || s.x - x > reach + 6 || x - s.x > reach + 6) continue
      const d = this.gap(s, x, y)
      if (d < near) { near = d; best = s }
    }
    return best
  }
  note(k: FxKind, x: number, y: number, side: number, a = 0, b = 0, id = '', n = 0) {
    if (this.drawing && this.fx.length < 900) this.fx.push({ k, x, y, side, a, b, id, n })
  }

  // ---- money -------------------------------------------------------------------------------
  earn(side: Side, amount: number) {
    const own = this.sides[side]
    own.gold += amount * own.eco; own.stats.earned += amount * own.eco
  }
  pay(side: Side, amount: number) { this.sides[side].gold -= amount; this.sides[side].stats.spent += amount }
  /** Crystals a second. */
  income(side: Side) {
    const own = this.sides[side]
    let sum: number = CORE_INCOME[own.core.level - 1] * this.sky.core
    for (const site of this.contest.held(side, 'ore')) sum += ORE[site.level - 1] * this.sky.ore
    return sum * own.mods.income * own.eco
  }
  /** A windfall from outside the rules. */
  chest(side: Side, gold: number) {
    const own = this.sides[side]
    own.gold += gold
    for (const tactic of own.tactics) tactic.charge = 1
    this.note('chest', own.core.x, own.core.y, side, gold)
  }

  // ---- harm --------------------------------------------------------------------------------
  /** The shield around each core, for the picture: how far it reaches and how much of it is left, from 1 to 0. */
  get shield() { return { r: HOME, left: (1 - this.guard) / (1 - SHIELD[0]) } }
  /** Share of the damage a body takes: home ground protects. */
  shelter(j: number) {
    const side = this.crowd.side[j]
    if (side === NEUTRAL) return 1
    const { core } = this.sides[side]
    return this.crowd.duty[j] === FRONT && (this.crowd.x[j] - core.x) ** 2 + (this.crowd.y[j] - core.y) ** 2 < HOME * HOME ? this.guard : 1
  }
  /** Somebody has fallen. */
  fell(i: number, def: UnitDef) {
    const { crowd } = this, side = crowd.side[i]
    this.note('die', crowd.x[i], crowd.y[i], side, crowd.type[i], crowd.heading[i], '', crowd.rank[i])
    if (side === NEUTRAL) {
      // Guards pay whoever attacks them.
      const site = this.contest.sites[crowd.post[i]]
      if (site) for (const s of [0, 1] as const) if (site.press[s] > 0) this.earn(s, def.power * BOUNTY * 1.6 / (site.press[0] > 0 && site.press[1] > 0 ? 2 : 1))
      return
    }
    const own = this.sides[side], foe = this.sides[1 - side], { gift } = own.race
    own.stats.lost++; crowd.tally.lost[side * UNITS.length + crowd.type[i]]++
    this.earn((1 - side) as Side, def.power * BOUNTY * (foe.mods.bounty + foe.scrap) * this.sky.bounty)
    if (!own.gifted) return
    if (gift.kind === 'clutch') own.eggs += def.power * gift.share * own.zeal
    else if (gift.kind === 'fall') this.comeDown(i, def, gift.gun)
  }
  /** One of the meteor folk has fallen, and takes somebody along. */
  private comeDown(i: number, def: UnitDef, gun: Gun) {
    const { crowd } = this, side = crowd.side[i] as Side, own = this.sides[side], duty = crowd.duty[i], post = crowd.post[i], x = crowd.x[i], y = crowd.y[i], n = gunNumber(gun)
    const foe = crowd.nearest(side, duty, post, x, y, gun.range, n, true), mark = foe < 0 ? this.nearestStruct(side, duty, post, x, y, gun.range) : undefined
    if (foe < 0 && !mark) return
    const power = gun.damage * def.power ** .8 * RANK_DAMAGE[crowd.rank[i]] * own.mods.damage * (1 + own.edge) * own.zeal
    crowd.grade = def.giant ? 3 : def.r > .7 ? 2 : def.r > .45 ? 1 : 0
    crowd.fire(n, side, duty, post, x, y, flies(def) ? FLY : .5 + def.r, -2, foe, mark ?? null, power, power)
    own.heat = Math.min(1, own.heat + .03)
  }
  batter(s: Struct, amount: number, by: number) {
    if (!s.alive) return
    const from = by < 2 ? this.sides[by as Side] : null
    if (from?.gifted && from.race.gift.kind === 'focus') {
      const { step, top } = from.race.gift
      s.lit = kindle(s.lit, this.time - s.litAt); s.litAt = this.time
      amount *= 1 + step * from.zeal * Math.min(top, s.lit - 1)
    }
    amount *= 1 + Math.max(0, this.time - this.sky.storm) / 30 * .35
    if (by < 2) this.crowd.credit(by, Math.min(s.hp, amount), false)
    s.hp -= amount
    s.hurtAt = this.time
    if (s.hp <= 0) this.raze(s, by)
  }
  /** Splash on buildings. */
  shake(side: number, duty: number, post: number, x: number, y: number, r: number, damage: number) {
    const list = duty === RAID ? this.contest.sites[post]?.turrets ?? [] : duty === HOLD || side === NEUTRAL ? [] : this.foes[side as Side]
    for (const s of [...list]) if (s.alive && s.side !== side && this.gap(s, x, y) < r) this.batter(s, damage, side)
  }
  private raze(s: Struct, by: number) {
    s.alive = false; s.hp = 0
    if (s.kind === 'core') {
      if (this.winner === null) this.winner = (1 - s.side) as Side
      this.note('raze', s.x, s.y, s.side, s.r, s.level, 'core', s.id)
      return
    }
    if (by < 2 && by !== s.side) {
      const prize = (s.kind === 'turret' ? 22 + 10 * s.level : 40 + s.invested * .3) * this.sides[by as Side].mods.bounty
      this.earn(by as Side, prize)
      this.note('gold', s.x, s.y, by, prize * this.sides[by as Side].eco)
      if (s.kind !== 'turret') this.sides[by as Side].stats.razed++
    }
    if (s.side !== NEUTRAL && s.kind !== 'turret') this.sides[s.side].stats.ruined++
    this.note('raze', s.x, s.y, s.side, s.r, s.level, s.def?.id ?? 'turret', s.id)
    this.drop(s)
    if (s.kind === 'turret') this.contest.disarmed(s)
  }
  private drop(s: Struct) {
    s.alive = false
    this.structs = this.structs.filter(o => o !== s); this.byId.delete(s.id)
    this.survey()
  }

  // ---- buildings ---------------------------------------------------------------------------
  raiseTurret(site: Site, x: number, y: number, hp: number, place: number) {
    const turret = this.add({ side: site.owner, kind: 'turret', x, y, r: .95, hp, level: site.level, gun: gunNumber(TURRET), batch: place, site: site.index })
    this.survey()
    return turret
  }
  /** Whether a side has met the conditions for a building, apart from its price and place. */
  unlocked(side: Side, id: string): Refusal | null {
    const def = buildById.get(id), own = this.sides[side]
    if (!def || def.race !== own.race.id) return 'unknown'
    if (this.lacks(def.role)) return 'closed'
    if (own.core.level < def.core) return 'core'
    if (def.limit && this.count(side, def) >= def.limit) return 'limit'
    return null
  }
  count(side: Side, def: BuildDef) { return this.structs.reduce((n, s) => n + Number(s.side === side && s.def === def), 0) }
  buildPrice(side: Side, def: BuildDef) { return Math.round(def.cost * (def.limit ? 1 : DEARER ** this.count(side, def)) / 5) * 5 }
  /** Puts up a building at the closest free spot to a wish; without a wish the base picks one. */
  build(side: Side, id: string, x?: number, y?: number): Outcome {
    if (this.winner !== null) return 'over'
    const def = buildById.get(id)
    if (!def) return 'unknown'
    const why = this.unlocked(side, id)
    if (why) return why
    const price = this.buildPrice(side, def)
    if (this.sides[side].gold < price) return 'gold'
    const spot = x === undefined ? suggest(this, side, def) : settle(this, side, def.r, x, y!)
    if (!spot) return 'full'
    this.pay(side, price)
    if (def.troops) this.sides[side].stats.camps.push(id)
    this.place(side, def, spot[0], spot[1], 1, price)
    this.note('build', spot[0], spot[1], side, def.r, 0, id)
    return null
  }
  /** Without a price or a question, for set-ups and tests. */
  place(side: Side, def: BuildDef, x: number, y: number, level = 1, invested = def.cost): Struct {
    const s = this.add({ side, kind: def.kind, def, x, y, r: def.r, hp: def.hp * LEVEL_HP[level - 1] * this.sides[side].mods.build, level, invested, gun: def.gun ? gunNumber(def.gun) : -1 })
    // A new camp sends its first squad quickly; a new tower needs half a breath.
    s.clock = def.period ? def.period * .7 : def.gun ? def.gun.every * .5 : 0
    this.survey()
    return s
  }
  canPlace(side: Side, def: BuildDef, x: number, y: number) { return canPlace(this, side, def.r, x, y) }
  /** Price of the next level, or null at the top. */
  upgradePrice(s: Struct): number | null {
    if (s.kind === 'core') return s.level < MAX_CORE ? CORE_COST[s.level - 1] : null
    return s.def && s.def.kind !== 'hall' && s.level < MAX_LEVEL ? upgradeCost(s.def, s.level) : null
  }
  /** One of a kind that stands already and would make more of the crystals than another one of it. */
  wiser(side: Side, def: BuildDef): Struct | undefined {
    const price = this.buildPrice(side, def), { core } = this.sides[side]
    return this.structs.find(s => s.alive && s.side === side && s.def === def && def.kind !== 'hall' && s.level < MAX_LEVEL && core.level >= coreForLevel(s.level + 1) && (powerOf(def, s.level + 1) - powerOf(def, s.level)) / this.upgradePrice(s)! > 1 / price)
  }
  upgrade(s: Struct): Outcome {
    if (this.winner !== null) return 'over'
    const price = this.upgradePrice(s)
    if (!s.alive || price === null || s.side === NEUTRAL) return 'max'
    const own = this.sides[s.side]
    if (s.kind !== 'core' && own.core.level < coreForLevel(s.level + 1)) return 'core'
    if (own.gold < price) return 'gold'
    this.pay(s.side, price)
    if (s.kind === 'camp') own.stats.raised++
    s.level++; s.invested += price
    const max = s.kind === 'core' ? CORE_HP[s.level - 1] * (this.config.sides[s.side as Side].hull ?? 1) : s.def!.hp * LEVEL_HP[s.level - 1] * own.mods.build
    // A new level also patches up part of the damage.
    s.hp = Math.min(max, s.hp + max - s.max + max * .15); s.max = max
    this.note('upgrade', s.x, s.y, s.side, s.level, s.r, s.def?.id ?? 'core', s.id)
    return null
  }
  refund(s: Struct) { return Math.round(s.invested * .5 * (.4 + .6 * s.hp / s.max)) }
  sell(s: Struct): Outcome {
    if (this.winner !== null) return 'over'
    if (!s.alive || !s.def || s.side === NEUTRAL) return 'unknown'
    this.sides[s.side].gold += this.refund(s)
    this.note('sell', s.x, s.y, s.side, s.r, 0, s.def.id, s.id)
    this.drop(s)
    return null
  }
  /** Keeps a camp or tower for the places around the battlefield, or sends it back to the front. */
  dedicate(s: Struct, special: boolean): Outcome {
    if (!s.alive || !s.def || s.def.kind === 'hall') return 'unknown'
    s.special = special
    // The last one gone, nobody is left to go after anything.
    if (!special && s.side !== NEUTRAL && !this.contest.dedicated(s.side)) for (const index of [...this.contest.hunts[s.side]]) this.contest.hunt(s.side, index)
    return null
  }
  /** Research a building offers right now, in order; finished ones are left out. */
  projects(s: Struct): ResearchDef[] {
    return s.side === NEUTRAL ? [] : (s.def?.research ?? []).map(id => researchById.get(id)!).filter(r => !this.sides[s.side as Side].done.has(r.id))
  }
  research(s: Struct, id: string): Outcome {
    if (this.winner !== null) return 'over'
    const project = researchById.get(id)
    if (!s.alive || !project || s.side === NEUTRAL || !s.def?.research?.includes(id)) return 'unknown'
    const own = this.sides[s.side]
    if (own.done.has(id)) return 'done'
    if (s.project || this.structs.some(o => o.side === s.side && o.project?.id === id)) return 'busy'
    if (project.after && !own.done.has(project.after)) return 'after'
    if (own.core.level < (project.core ?? 1)) return 'core'
    if (own.gold < project.cost) return 'gold'
    this.pay(s.side, project.cost)
    s.project = { id, left: project.seconds, total: project.seconds }
    return null
  }
  private learn(s: Struct, project: ResearchDef) {
    const own = this.sides[s.side as Side], { crowd } = this
    own.done.add(project.id)
    for (const [key, value] of Object.entries(project.mods) as [keyof Mods, number][]) {
      const before = own.mods[key]
      own.mods[key] += value
      const grown = own.mods[key] / before
      if (key === 'build') for (const o of this.structs) if (o.side === s.side && o.kind !== 'core') { o.hp *= grown; o.max *= grown }
      if (key === 'hp') for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] === s.side) { crowd.hp[i] *= grown; crowd.max[i] *= grown }
    }
    this.note('learn', s.x, s.y, s.side, 0, 0, project.id, s.id)
  }

  // ---- tactics -----------------------------------------------------------------------------
  /** Aimed ones go to the thickest crowd when no spot is given. */
  cast(side: Side, id: string, x?: number, y?: number): Outcome {
    if (this.winner !== null) return 'over'
    const own = this.sides[side], state = own.tactics.find(o => o.def.id === id), def = tacticById.get(id)
    if (!state || !def) return 'unknown'
    if (state.charge < 1) return 'cooling'
    if (def.effect === 'strike') {
      if (x === undefined) { const crowd = this.crowd.densest(side, own.core.x, own.core.y, 999); if (!crowd) return 'nobody'; [x, y] = crowd }
      this.strike(side, x, y!, def.area!, def.amount!, def.id)
    } else if (def.effect === 'drop') {
      [x, y] = this.behindFront(side)
      this.deploy(side, def.troops!, x, y, 6)
    } else if (def.effect === 'frenzy') { own.frenzyUntil = this.time + def.seconds!; own.frenzyBy = def.amount!; x = own.core.x; y = own.core.y }
    else {
      this.crowd.heal(side, def.amount!)
      for (const s of this.structs) if (s.side === side && s.kind !== 'core') s.hp = Math.min(s.max, s.hp + s.max * .25)
      x = own.core.x; y = own.core.y
    }
    state.charge = 0; own.stats.tactics++
    this.note('cast', x!, y!, side, def.area ?? 0, def.seconds ?? 0, id)
    return null
  }
  /** One blow from above, some seconds from now. Of nobody's side it hits both. */
  plunge(x: number, y: number, r: number, damage: number, raze: number, side: Owner, id: string, delay: number) { this.falling.push({ at: this.time + delay, x, y, r, damage, raze, side, id }) }
  /** A rain of blows over a circle, one after the other. */
  strike(side: Side, x: number, y: number, area: number, damage: number, id: string, delay = .7, blows: number = RAIN.blows) {
    for (let n = 0; n < blows; n++) {
      const a = n * 2.399 + this.random(), d = area * .8 * Math.sqrt((n + .3) / blows)
      this.plunge(x + Math.cos(a) * d, y + Math.sin(a) * d, area * .46, damage * RAIN.troops, damage * RAIN.buildings, side, id, delay + n * .11)
    }
  }
  /** Sets troops down around a spot; returns how many found room. */
  deploy(side: Side, troops: readonly { unit: string; count: number }[], x: number, y: number, wide: number) {
    const { rock } = this.field, own = this.sides[side]
    let n = 0
    for (const { unit, count } of troops) {
      const rank = this.rankOf(side, unit)
      for (let k = 0; k < count && own.count < SIDE_CAP; k++, n++) {
        const a = n * 2.399, d = wide * Math.sqrt(this.random()), px = Math.max(1, Math.min(W - 1, x + Math.cos(a) * d)), py = Math.max(1, Math.min(H - 1, y + Math.sin(a) * d)), free = !rock[(py | 0) * W + (px | 0)]
        this.crowd.spawn(unit, side, free ? px : x, free ? py : y, FRONT, -1, 0, 0, rank)
        own.stats.made++
      }
    }
    return n
  }
  /** Gear of troops that do not step straight out of a camp: that of the best camp of their kind. */
  rankOf(side: Side, unit: string) { return this.structs.reduce((best, s) => s.side === side && s.def?.troops?.some(squad => squad.unit === unit) ? Math.max(best, s.level - 1) : best, 0) }
  /** A spot behind the own line where help can arrive: on the road where most of the army is. */
  private behindFront(side: Side): [number, number] {
    const { field, crowd } = this, dir = side ? -1 : 1, along = side ? Math.min(.92, Math.max(this.front + .07, .2)) : Math.max(.08, Math.min(this.front - .07, .8))
    const heads = field.half.map(() => 0), sums = field.half.map(() => 0)
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] === side && crowd.duty[i] === FRONT) {
      const c = Math.min(H - 1, crowd.y[i] | 0) * W + Math.min(W - 1, crowd.x[i] | 0)
      if (field.open[c] && Math.abs(field.way[c] - along) < .06) { heads[field.road[c]]++; sums[field.road[c]] += field.aside[c] }
    }
    const road = heads.indexOf(Math.max(...heads)), off = heads[road] > 4 ? Math.max(-field.half[road] + 4, Math.min(field.half[road] - 4, sums[road] / heads[road])) : 0
    for (let k = 0; k < 14; k++) { const [x, y] = field.at(along - dir * k * .008, off, road); if (!field.rock[(y | 0) * W + (x | 0)]) return [x, y] }
    return field.at(along, 0, road)
  }
  /** Whether the last resort can be used. */
  resortState(side: Side): Outcome {
    const own = this.sides[side]
    return this.winner !== null ? 'over' : this.lacks('resort') ? 'closed' : own.spent ? 'spent' : this.time < PERIL.after ? 'cooling' : this.time > own.perilUntil ? 'calm' : null
  }
  /** Something desperate that only an army on the brink may do, once in a battle. */
  resort(side: Side): Outcome {
    const why = this.resortState(side)
    if (why) return why
    const own = this.sides[side], { resort } = own.race, { crowd } = this, [ax, ay] = this.field.ahead[side]
    own.spent = true; own.stats.tactics++
    this.note('resort', own.core.x, own.core.y, side, 0, 0, resort.id)
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] === 1 - side && crowd.duty[i] === FRONT) crowd.hurt(i, resort.damage * DESPAIR.flat + crowd.max[i] * DESPAIR.share)
    this.deploy(side, resort.troops, own.core.x + ax * 9, own.core.y + ay * 9, 8)
    return null
  }

  // ---- one step ----------------------------------------------------------------------------
  step() {
    if (this.winner !== null) return
    this.time += STEP; this.ticks++
    this.crowd.index()
    this.watch()
    this.sky.step()
    this.economy()
    if (this.winner !== null) return
    this.contest.step()
    if (this.config.colossus) this.loom(this.config.colossus)
    if (this.config.mission && this.strive(this.config.mission)) return
    this.crowd.land()
    this.rain()
    this.towers()
    this.crowd.move()
    this.crowd.sweep()
    for (const own of this.sides) own.salvo = false
  }
  /** The great machine gathers power, and fires where the enemy stands thickest. */
  private loom({ side, first, every, area, damage, jam }: Colossus) {
    const foe = (1 - side) as Side, begun = this.time >= first
    this.colossus = Math.min(1, this.colossus + STEP / (begun ? every : Math.max(1, first)) * Math.max(.25, 1 - (begun ? this.contest.held(foe).length * jam : 0)))
    if (this.colossus < 1) return
    const [x, y] = this.crowd.densest(side, this.sides[side].core.x, this.sides[side].core.y, 999) ?? this.field.at(this.front)
    this.colossus = 0
    this.note('omen', x, y, NEUTRAL, area, 3.2, 'colossus')
    this.strike(side, x, y, area, damage, 'colossus', 3.2, 14)
  }
  /** Whether the first side has done what it came for. Then help from outside ends the battle. */
  private strive(mission: Mission) {
    this.mission = mission.kind === 'last' ? this.time : this.contest.held(0).length >= mission.count ? this.mission + STEP : Math.max(0, this.mission - STEP * .5)
    if (this.mission < mission.seconds) return false
    this.raze(this.sides[1].core, 0)
    return true
  }
  /** Finds the front line: where the foremost tenth of each army stands. */
  private watch() {
    if (this.ticks % 8) return
    const { crowd } = this, { way, open } = this.field, lead = [.08, .92], parts = 120
    for (const side of [0, 1] as const) {
      const share = new Float32Array(parts + 1)
      let total = 0
      for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] === side && crowd.duty[i] === FRONT) {
        const c = Math.min(H - 1, crowd.y[i] | 0) * W + Math.min(W - 1, crowd.x[i] | 0), p = crowd.strength(i)
        if (open[c]) { share[(way[c] * parts) | 0] += p; total += p }
      }
      let seen = 0
      for (let k = 0; k <= parts && total > 0; k++) {
        const at = side ? k : parts - k
        seen += share[at]
        if (seen >= total * .1) { lead[side] = (at + .5) / parts; break }
      }
    }
    this.front += ((lead[0] + lead[1]) / 2 - this.front) * .12
  }
  /** How far along a side's gift is, from 0 to 1. */
  gift(side: Side) {
    const own = this.sides[side], { gift } = own.race
    return Math.max(0, Math.min(1, gift.kind === 'clutch' ? own.eggs / gift.full : gift.kind === 'volley' ? 1 - (own.volleyAt - this.time) / gift.every : gift.kind === 'veil' ? this.crowd.hidden[side] / Math.max(1, own.count) : own.heat))
  }
  private economy() {
    const { contest } = this
    const worn = SHIELD[0] + (SHIELD[1] - SHIELD[0]) * Math.min(1, this.time / this.sky.storm)
    this.guard = worn + (1 - worn) * Math.max(0, Math.min(1, (this.time - this.sky.storm) / 150))
    for (const own of this.sides) {
      const { side } = own, foe = this.sides[1 - side], gain = this.income(side) * STEP
      own.gold += gain; own.stats.earned += gain
      own.edge = own.sightline = own.scrap = 0; own.cover = own.ward
      let speed = own.mods.tactic
      for (const site of contest.held(side, 'arsenal')) { own.edge += ARSENAL[site.level - 1].damage; own.sightline += ARSENAL[site.level - 1].reach }
      for (const site of contest.held(side, 'well')) speed += WELL[site.level - 1]
      for (const site of contest.held(side, 'salvage')) own.scrap += SALVAGE[site.level - 1]
      // Two shields never add up to a wall.
      for (const site of contest.held(side, 'aegis')) own.cover += AEGIS[site.level - 1] * (1 - own.cover)
      for (const tactic of own.tactics) tactic.charge = Math.min(1, tactic.charge + STEP / tactic.def.charge * speed)
      if (this.time > PERIL.after && !own.spent && foe.count >= PERIL.foes && own.power < (own.power + foe.power) * PERIL.share) own.perilUntil = this.time + PERIL.linger
      // ---- what the race does by itself
      const { gift } = own.race
      own.heat = Math.max(0, own.heat - STEP * .4)
      if (gift.kind === 'volley') {
        if (own.gifted && this.time >= own.volleyAt) { own.volleyAt = this.time + gift.every / own.zeal; own.salvo = true; this.note('volley', ...this.behindFront(side), side) }
      } else if (gift.kind === 'clutch' && own.gifted && own.eggs >= gift.full) {
        own.eggs -= gift.full
        const [ax, ay] = this.field.ahead[side], x = own.core.x + ax * (own.core.r + 1.5), y = own.core.y + ay * (own.core.r + 1.5)
        this.deploy(side, gift.troops, x, y, 4)
        this.note('hatch', x, y, side, gift.full)
      }
    }
    if (this.time > this.sky.burning) {
      // The side that has been pushed back burns faster, so a stalemate still finds its winner.
      const lead = Math.max(.1, Math.min(.9, .5 + (this.front - .5) * 1.7)), [a, b] = this.sides
      for (const own of this.sides) own.core.hp -= own.core.max * .0085 * (own.side ? lead : 1 - lead) * 2 * STEP
      const fallen = a.core.hp / a.core.max <= b.core.hp / b.core.max ? a.core : b.core
      if (fallen.hp <= 0) { this.raze(fallen, 1 - (fallen.side as Side)); return }
    }
    for (const s of [...this.structs]) {
      if (s.side === NEUTRAL || !s.alive) continue
      if (s.kind !== 'core' && s.hp < s.max && this.time > s.hurtAt + REST) s.hp = Math.min(s.max, s.hp + s.max * MENDING * STEP)
      if (!s.def) continue
      if (s.project) {
        s.project.left -= STEP
        if (s.project.left <= 0) { const project = researchById.get(s.project.id)!; s.project = undefined; this.learn(s, project) }
      }
      if (s.def.period) this.train(s, this.sides[s.side])
    }
  }
  /** How much more a camp sends thanks to captured gates. */
  private crowding(side: Side) { return this.contest.held(side, 'gate').reduce((sum, site) => sum + GATE[site.level - 1], 1) }
  private train(s: Struct, own: SideState) {
    const def = s.def!, period = def.period!
    s.clock += STEP * LEVEL_OUTPUT[s.level - 1] * this.crowding(own.side)
    if (s.clock < period) return
    const which = squadAt(def, s.level, s.batch), { unit, count } = def.troops![which]
    const wanted = count * own.mods.muster + s.carry[which], size = Math.floor(wanted + 1e-6)
    if (own.count + size > SIDE_CAP) { s.clock = period; return }
    s.clock -= period; s.carry[which] = Math.max(0, wanted - size); s.batch++
    const order = this.contest.assign(own.side, s.special), type = unitIndex.get(unit)!, { r } = unitById.get(unit)!, [ax, ay] = this.field.ahead[own.side]
    const x = order.gate?.x ?? s.x + ax * (s.r + .7), y = order.gate?.y ?? s.y + ay * (s.r + .7), files = Math.min(4, size)
    for (let n = 0; n < size; n++) {
      // Squads step out four abreast.
      const file = (n % 4 - (files - 1) / 2) * r * 2.3, rank = Math.floor(n / 4) * r * 1.9 * (order.gate ? -1 : .6)
      this.crowd.spawn(type, own.side, x + ax * rank - ay * file + (this.random() - .5) * .3, y + ay * rank + ax * file + (this.random() - .5) * .3, order.duty, order.post, order.crew, Number(s.special), s.level - 1)
    }
    own.stats.made += size
    this.note('squad', s.x, s.y, own.side, size, order.duty === MUSTER || order.duty === FRONT ? 0 : 1, unit, s.id)
    if (order.gate) this.note('gate', order.gate.x, order.gate.y, own.side, size, 0, unit, order.gate.index)
  }
  /** What falls from above, and what lies on the ground and burns. */
  private rain() {
    if (this.falling.length) {
      const due = this.falling.filter(f => f.at <= this.time)
      if (due.length) this.falling = this.falling.filter(f => f.at > this.time)
      for (const f of due) { this.crowd.burst(undefined, f.side, FRONT, -1, f.x, f.y, f.r, f.damage, f.raze); this.note('strike', f.x, f.y, f.side, f.r, 0, f.id) }
    }
    if (this.pools.length && this.ticks % 4 === 0) {
      this.pools = this.pools.filter(p => p.until > this.time)
      for (const p of this.pools) this.crowd.burst(undefined, p.side, p.duty, p.post, p.x, p.y, p.r, p.dps * STEP * 4, 0, 'ground')
    }
  }
  private towers() {
    for (const s of [...this.structs]) {
      if (s.gun < 0 || !s.alive) continue
      const gun = GUNS[s.gun]
      s.clock += STEP
      if (s.clock < gun.every) continue
      if (!this.shootFrom(s)) { s.clock = Math.min(s.clock, gun.every); continue }
      s.clock = Math.max(0, s.clock - gun.every); s.firedAt = this.time
    }
  }
  /** One shot from a building. Returns false when there is nothing to shoot at. */
  private shootFrom(s: Struct): boolean {
    const { crowd } = this, gun = GUNS[s.gun], high = s.kind === 'core' ? 5 : s.kind === 'turret' ? 1.7 : 3.4
    crowd.grade = Math.min(3, s.level - 1)
    if (s.kind === 'turret') {
      const duty = s.side === NEUTRAL ? 3 : HOLD, foe = crowd.nearest(s.side, duty, s.site, s.x, s.y, gun.range, s.gun)
      if (foe < 0) return false
      this.point(s, crowd.x[foe], crowd.y[foe])
      const power = gun.damage * TURRET_POWER[s.level - 1] * (s.side === NEUTRAL ? 1 : this.sides[s.side].mods.sites)
      crowd.fire(s.gun, s.side, duty, s.site, s.x, s.y, high, -1, foe, null, power, 0)
      return true
    }
    const side = s.side as Side, own = this.sides[side]
    if (s.kind === 'core') {
      const foe = crowd.nearest(side, FRONT, -1, s.x, s.y, gun.range + s.r, s.gun)
      if (foe < 0) return false
      this.point(s, crowd.x[foe], crowd.y[foe])
      crowd.fire(s.gun, side, FRONT, -1, s.x, s.y, high, -1, foe, null, gun.damage * (1 + CORE_GUN * (s.level - 1)), 0)
      return true
    }
    const def = s.def!.gun!, power = TOWER_POWER[s.level - 1] * own.mods.tower, damage = def.damage * power, raze = (def.raze ?? def.damage) * power
    const focus = s.special ? this.contest.focus(side) : null
    if (s.special && !focus) return false
    const duty = focus?.duty ?? FRONT, post = focus?.site.index ?? -1
    if (focus) {
      const { site } = focus, foe = crowd.nearest(side, duty, post, site.x, site.y, RING + 9, s.gun)
      const turret = duty === RAID ? site.turrets.find(o => o.alive && o.side !== side) : undefined
      if (foe < 0 && !turret) return false
      this.point(s, foe >= 0 ? crowd.x[foe] : turret!.x, foe >= 0 ? crowd.y[foe] : turret!.y)
      const at = foe >= 0 && (!turret || this.random() < .6) ? foe : -1
      this.release(s, side, duty, post, high, at, at < 0 ? turret ?? null : null, damage, turret ? Math.min(raze, damage * 2.4) : 0)
      return true
    }
    if (def.aim === 'camps' || def.aim === 'towers' || def.aim === 'all' && this.random() < .45) {
      const target = this.victim(side, def.aim)
      if (target) { this.point(s, target.x, target.y); this.release(s, side, duty, post, high, -1, target, damage, raze); return true }
    }
    // Sticks to one part of the line for a while, so the fire looks and works like fire and not like rain.
    if (this.time > s.aimAt || !this.stillThere(s)) {
      const spot = crowd.densest(side, s.x, s.y, gun.range * (1 + own.sightline))
      if (!spot || spot[2] < .7) return false
      this.point(s, spot[0], spot[1]); s.aimAt = this.time + 1.3
    }
    const foe = crowd.nearest(side, duty, post, s.aimX + (this.random() - .5) * 3, s.aimY + (this.random() - .5) * 3, 5.5, s.gun)
    if (foe < 0) { s.aimAt = -1; return false }
    const sure = 1 + SURE.more * Math.max(0, Math.min(1, (SURE.far - Math.hypot(crowd.x[foe] - s.x, crowd.y[foe] - s.y)) / (SURE.far - SURE.near)))
    this.release(s, side, duty, post, high, foe, null, damage * sure, raze)
    return true
  }
  private point(s: Struct, x: number, y: number) { s.aimX = x; s.aimY = y }
  private stillThere(s: Struct) { const { crowd } = this; return crowd.weight[1 - (s.side as Side)][Math.min(Math.ceil(H / 2.5) - 1, (s.aimY / 2.5) | 0) * Math.ceil(W / 2.5) + Math.min(Math.ceil(W / 2.5) - 1, (s.aimX / 2.5) | 0)] > 0 }
  private release(s: Struct, side: Side, duty: number, post: number, high: number, foe: number, mark: Struct | null, damage: number, raze: number) {
    const { crowd } = this, gun = GUNS[s.gun], x = foe >= 0 ? crowd.x[foe] : mark!.x, y = foe >= 0 ? crowd.y[foe] : mark!.y
    if (gun.pierce) {
      crowd.striker = s.gun
      const far = Math.hypot(x - s.x, y - s.y) || 1, dx = (x - s.x) / far, dy = (y - s.y) / far
      for (let k = -2; k <= 3; k++) this.crowd.burst(gun, side, duty, post, x + dx * k * 3, y + dy * k * 3, gun.splash!, damage, k ? 0 : raze)
      crowd.striker = -1
      const { drawing } = this
      if (drawing) crowd.shoot(s.gun, side, duty, post, s.x, s.y, high, -1, -1, null, x + dx * 9, y + dy * 9, 0, 0, 0)
    } else crowd.fire(s.gun, side, duty, post, s.x, s.y, high, -1, foe, mark, damage, raze)
    this.note('tower', s.x, s.y, side, x, y, gun.look, s.id)
  }
  /** Which enemy building a siege gun takes on: the one that is shaken the most, so all of them bring down one after the other. Now and then a shot goes elsewhere. */
  private victim(side: Side, aim: 'camps' | 'towers' | 'all'): Struct | null {
    const foes = this.foes[side].filter(s => s.alive), kind = aim === 'towers' ? 'tower' : 'camp'
    let list = foes.filter(s => s.kind === kind)
    if (!list.length || aim === 'all') list = foes.filter(s => s.kind !== 'core')
    if (!list.length) return foes[0] ?? null
    list.sort((a, b) => a.hp / a.max - b.hp / b.max)
    return list[this.random() < .82 ? 0 : Math.floor(this.random() * list.length)]
  }
}
export { FLY }
export { BURNING, STORM } from './sky'
