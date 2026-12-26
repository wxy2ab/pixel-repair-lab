// The battle itself: a fixed-step, seeded simulation with no drawing and no DOM, so the screen, the opponent and the
// balance checks all run the same rules. The bodies live in `crowd.ts`, their fighting in `fight.ts`, `shots.ts` and
// `skills.ts`, whatever fills a piece of ground for a while in `fields.ts`, and the places around it all in `contest.ts`.
import { seeded, type Dice } from '../star-claw/dice'
import { ARMS, armNumber, baseMods, buildById, coreForLevel, CORE_COST, CORE_HP, CORE_INCOME, DEARER, drillsAt, LEVEL_HP, LEVEL_OUTPUT, MAX_CORE, MAX_LEVEL, powerOf, periodOf, raceById, RADIUS, researchById, RETOOL, sendsOf, squadPower, tacticById, TOWER_POWER, unitIndex, UNITS, upgradeCost } from './content'
import { Contest, type Site } from './contest'
import { Crowd, FRONT, HOLD, LIVING, MUSTER, RAID, SIDE_CAP, STEP } from './crowd'
import { Escorts } from './escorts'
import { Fields } from './fields'
import { Fight } from './fight'
import { buildField, H, W, type Field } from './maps'
import { canPlace, settle, suggest, type Snag } from './placement'
import { EXPOSED, FAST_SWEEP, look, SWEEP, type Report } from './radar'
import { Shots, type Origin } from './shots'
import { AEGIS, ARSENAL, GATE, ORE, RING, SALVAGE, SOLID, TURRET, TURRET_POWER, WELL } from './sites'
import { Skills } from './skills'
import { Sky } from './sky'
import { NEUTRAL, type BattleConfig, type BuildDef, type Crew, type Feature, type Klass, type Mods, type Owner, type RaceDef, type ResearchDef, type Side, type SideSetup, type TacticDef, type UnitDef } from './types'
import { hyp } from './vec'
import { FALLING, PLAINLY, TACTIC, type Coming, type Witness } from './witness'

export { SIDE_CAP, STEP }
/** Crystals for a defeated rifleman. */
const BOUNTY = .3
/** Within this many metres of the own core its shield takes part of the harm, so a losing side can rally: the share that gets
 * through at the start and when the storm sets in, which then wears the shield down for good. */
const HOME = 42, SHIELD = [.45, .8] as const
/** Untouched for this long, buildings mend themselves. */
const REST = 7, MENDING = .011
/** The guns of rapid towers catch shells and missiles this close to them, this often. */
const CATCH = { reach: 26, luck: .4 } as const
/** Heights that buildings shoot from. */
const SPOUT = { core: 6.4, camp: 3, tower: 4.7, hall: 3, turret: 1.9, thing: 2 } as const

/** A `thing` is something a task is about: a relay, a nest, a lamp. It can be struck like a building, but sends nobody and shoots at nobody. */
export type StructKind = 'core' | 'camp' | 'tower' | 'hall' | 'turret' | 'thing'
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
  /** Which of its squads a camp sends, and the one it is changing over to. */
  crew: number
  /** How much more than its even share of the hands a camp gets at a post where all of them share the same ones; 1 anywhere else. */
  hands: number
  retool?: { crew: number; left: number }
  retoolAt: number
  invested: number
  /** Parts of soldiers saved up for the next squad of each kind. */
  carry: number[]
  /** Squads sent so far; for a turret, its place on the ring. */
  batch: number
  /** Place a turret belongs to. */
  site: number
  /** The looks of a `thing`, and whether something does not mend by itself. */
  thing?: string; frail?: boolean
  /** Where a tower is aiming, and until when it sticks to that. */
  aimX: number; aimY: number; aimAt: number
}
export interface SideState {
  side: Side; race: RaceDef; gold: number; eco: number; core: Struct; mods: Mods
  done: Set<string>
  /** 0 to 1 per tactic. */
  tactics: { def: TacticDef; charge: number }[]
  /** When this side last bought something. */
  paidAt: number
  frenzyUntil: number; frenzyBy: number; pulseUntil: number; pulseBy: number
  /** What captured places add: to damage and range, to the prize for a defeated enemy, and the share of all harm their shield takes. */
  edge: number; sightline: number; scrap: number; cover: number
  /** Buildings that stood before the first second. */
  given: number
  /** Share of the usual speed at which its camps work, and for how many heads there is room. */
  pace: number; /** Strength it can feed, by the level of its core; nothing without a limit. */ rations: readonly number[] | null; most: number
  /** Whether the gift of its race works. Off for checks that compare the troops alone. */
  gifted: boolean
  /** The whole front fires one more round in this step. */
  salvo: boolean; volleyAt: number
  /** Strength gathered in eggs. */
  eggs: number
  /** How much a gift that has no clock of its own has been doing lately, from 0 to 1. */
  heat: number
  count: number; power: number
  /** What the radar has found on its last round, how far the next one is, from 0 to 1, what it has learned, and whom it has marked. */
  report: Report | null; sweep: number; sees: Set<'forecast' | 'sweep' | 'mark'>; quarry: Klass | null
  /** In a watch without an end: what the next wave is made of as far as the forecast tells, as shares of strength by number of the unit. Whoever gives advice goes by it there, because hardly anybody is on the field in a rest. */
  expects: Float32Array | null
  /** `camps` lists every camp ever put up, `raised` counts how often one of them was upgraded. */
  stats: { made: number; lost: number; razed: number; ruined: number; earned: number; spent: number; tactics: number; taken: number; lostSites: number; camps: string[]; raised: number; drills: number; retools: number; bled: number; /** Rounds of the radar. */ sweeps: number }
}
export type FxKind = 'raze' | 'build' | 'upgrade' | 'sell' | 'learn' | 'squad' | 'gold' | 'cast' | 'volley' | 'hatch' | 'chest' | 'strike'
  | 'retool' | 'sweep' | 'raid' | 'march' | 'beaten' | 'hunt' | 'siteup' | 'capture' | 'sally' | 'gift' | 'gate' | 'tower' | 'omen' | 'crate' | 'lit'
export interface Fx { k: FxKind; x: number; y: number; side: number; a: number; b: number; id: string; n: number }
export type Refusal = 'over' | 'unknown' | 'closed' | 'gold' | 'core' | 'after' | 'limit' | 'max' | 'busy' | 'done' | 'full' | 'cooling' | 'nobody' | 'nofoe' | 'owned' | 'foreign' | Snag
export type Outcome = null | Refusal

const BLOCK = 8, BW = Math.ceil(W / BLOCK), BH = Math.ceil(H / BLOCK)

export class Battle {
  /** What a snapshot leaves out: it comes back with the plan, or has nothing to do with the rules. */
  static readonly fixed = ['field', 'config', 'fx', 'drawing', 'witness', 'blocks', 'foes', 'wards']
  readonly field: Field
  readonly random: Dice
  readonly crowd: Crowd
  readonly shots: Shots
  readonly fields: Fields
  readonly skills: Skills
  readonly fight: Fight
  readonly escorts: Escorts
  readonly contest: Contest
  readonly sky: Sky
  time = 0
  ticks = 0
  winner: Side | null = null
  structs: Struct[] = []
  readonly sides: [SideState, SideState]
  /** What is on its way down from above. */
  falling: { at: number; x: number; y: number; r: number; damage: number; raze: number; push: number; side: Owner; id: string; troops?: TacticDef['troops']; /** The cast it belongs to, for the books. */ deed?: number }[] = []
  /** Things worth drawing since the last look. Off for headless runs. */
  fx: Fx[] = []
  drawing = false
  /** Whoever keeps the books, see `witness.ts`, and what is being done right now: why, by whom if he may be gone by now (`crowd.idOf`, a building
   * as its number below zero, or 0), and in which single deed. The rules never read any of it. */
  witness: Witness | null = null
  cause: number = PLAINLY
  author = 0
  deed = 0
  /** How many tactics have been called in so far, by both sides. */
  private casts = 0
  /** Where the two armies meet, from 0 at the first core to 1 at the second one. */
  front = .5
  /** What every kind of unit has done for each side: how many there were, how much enemy strength they felled, and how much of buildings they broke. */
  readonly ledger = [new Float64Array(UNITS.length * 3), new Float64Array(UNITS.length * 3)] as const
  /** Who has felled whom, in heads: `felled[side][unit * UNITS.length + victim]`. */
  readonly felled = [new Uint32Array(UNITS.length ** 2), new Uint32Array(UNITS.length ** 2)] as const
  /** What each core has lost its strength to: by kind of unit, then to towers and tactics, and at last to the storm. */
  readonly toll = [new Float64Array(UNITS.length + 2), new Float64Array(UNITS.length + 2)] as const
  private guard: number = SHIELD[0]
  /** Whether the star has the last word. */
  private burnt = false
  private readonly byId = new Map<number, Struct>()
  private blocks: Obstacle[][] = []
  private foes: [Struct[], Struct[]] = [[], []]
  /** What a task has put at one of the places: expeditions strike at it as they do at the turrets, and the armies leave it alone. */
  private wards: Struct[] = []
  private nextId = 1
  /** Rank every kind of unit has been drilled to, per side. */
  private readonly drills = [new Uint8Array(UNITS.length), new Uint8Array(UNITS.length)] as const

  constructor(readonly config: BattleConfig, seed: number) {
    this.random = seeded(seed)
    this.field = buildField(config.map, config.layout)
    this.crowd = new Crowd(this); this.shots = new Shots(this); this.fields = new Fields(this); this.skills = new Skills(this); this.fight = new Fight(this); this.escorts = new Escorts(this)
    this.sides = [this.enlist(0, config.sides[0]), this.enlist(1, config.sides[1])]
    this.sky = new Sky(this, seed)
    this.contest = new Contest(this)
    this.contest.populate()
    this.survey()
    for (const own of this.sides) for (const { role, level, special, crew } of config.sides[own.side].ready ?? []) {
      const def = own.race.builds.find(b => b.role === role)!, spot = suggest(this, own.side, def)
      if (!spot) continue
      const s = this.place(own.side, def, spot[0], spot[1], level)
      s.special = !!special; s.crew = Math.max(0, def.crews?.findIndex(o => o.id === crew) ?? 0); own.given++
    }
    for (const own of this.sides) for (const { unit, rank } of config.sides[own.side].drills ?? []) { this.drills[own.side][unitIndex.get(unit)!] = rank; for (let r = 1; r <= rank; r++) own.done.add(`drill-${unit}-${r}`) }
  }
  /** Whether this battle does without something. */
  lacks(feature: Feature) { return !!this.config.closed?.includes(feature) }
  /** Whether the first side has a line to hold instead of an enemy core to take: in a watch at the gate and in most missions. */
  get holding() { return !!this.config.endless || this.config.line !== undefined }
  private enlist(side: Side, setup: SideSetup): SideState {
    const [x, y] = this.field.cores[side], level = setup.core ?? 1, race = raceById.get(setup.race)!
    const core = this.add({ side, kind: 'core', x, y, r: 4.6, hp: CORE_HP[level - 1], level, gun: armNumber(race.core.gun) })
    return { side, race, paidAt: 0, gold: setup.gold, eco: setup.eco, core, mods: { ...baseMods(), shield: race.gift.kind === 'halo' ? race.gift.share : 0 }, done: new Set(), tactics: race.tactics.filter(def => !this.lacks(def.effect)).map(def => ({ def, charge: .35 })),
      frenzyUntil: -1, frenzyBy: 0, pulseUntil: -1, pulseBy: 0, edge: 0, sightline: 0, scrap: 0, cover: 0, given: 0, pace: setup.pace ?? 1, rations: setup.rations ?? null, most: setup.most ?? SIDE_CAP, gifted: true, salvo: false, volleyAt: race.gift.kind === 'volley' ? race.gift.every : 0, eggs: 0, heat: 0, count: 0, power: 0, report: null, sweep: 0, sees: new Set(), quarry: null, expects: null,
      stats: { made: 0, lost: 0, razed: 0, ruined: 0, earned: 0, spent: 0, tactics: 0, taken: 0, lostSites: 0, camps: [], raised: 0, drills: 0, retools: 0, bled: 0, sweeps: 0 } }
  }
  private add(part: Pick<Struct, 'side' | 'kind' | 'x' | 'y' | 'r' | 'hp'> & Partial<Struct>): Struct {
    const struct: Struct = { level: 1, clock: 0, born: this.time, hurtAt: -99, firedAt: -99, special: false, invested: 0, crew: 0, hands: 1, retoolAt: -99, carry: [], batch: 0, site: -1, aimX: 0, aimY: 0, aimAt: -1, alive: true, gun: -1, max: part.hp, ...part, id: this.nextId++ }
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
    this.wards = this.structs.filter(s => s.kind === 'thing' && s.site >= 0)
    this.foes = [this.structs.filter(s => s.side === 1 && s.kind !== 'turret' && !(s.kind === 'core' && this.config.rift) && !this.wards.includes(s)), this.structs.filter(s => s.side === 0 && s.kind !== 'turret' && !this.wards.includes(s))]
  }
  /** After somebody else has put the buildings back in their places. */
  resurvey() { this.survey() }
  structById(id: number) { return this.byId.get(id) }
  structsNear(x: number, y: number) { return this.blocks[Math.max(0, Math.min(BH - 1, (y / BLOCK) | 0)) * BW + Math.max(0, Math.min(BW - 1, (x / BLOCK) | 0))] }
  /** Distance from a point to the edge of a building. */
  gap(s: Struct, x: number, y: number) { return Math.sqrt((s.x - x) ** 2 + (s.y - y) ** 2) - s.r }
  /** What whoever is after a place strikes at. */
  private besieged(post: number): readonly Struct[] { const turrets = this.contest.sites[post]?.turrets ?? []; return this.wards.length ? [...turrets, ...this.wards.filter(s => s.site === post)] : turrets }
  /** The closest building a body with this duty may attack. */
  nearestStruct(side: number, duty: number, post: number, x: number, y: number, reach: number): Struct | undefined {
    if (side === NEUTRAL || duty === HOLD) return
    let best: Struct | undefined, near = reach
    for (const s of duty === RAID ? this.besieged(post) : this.foes[side]) {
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
  pay(side: Side, amount: number) { const own = this.sides[side]; own.gold -= amount; own.stats.spent += amount; own.paidAt = this.time }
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

  /** The rank a kind of unit has been drilled to. */
  drillOf(side: number, type: number) { return side < 2 ? this.drills[side as Side][type] : 0 }
  /** Drills a kind of unit without a camp and without a price: whoever comes with that skill already, or a gift of a task. */
  drill(side: Side, unit: string, rank: number) { this.drills[side][unitIndex.get(unit)!] = rank; this.crowd.refit(side) }

  // ---- harm --------------------------------------------------------------------------------
  /** The shield around each core, for the picture: how far it reaches and how much of it is left, from 1 to 0. */
  get shield() { return { r: HOME, left: (1 - this.guard) / (1 - SHIELD[0]) } }
  /** Share of the harm that reaches a body: home ground and captured domes take the rest. */
  wounds(j: number) {
    const side = this.crowd.side[j]
    if (side === NEUTRAL) return 1
    const { core, cover } = this.sides[side], home = this.crowd.duty[j] === FRONT && (this.crowd.x[j] - core.x) ** 2 + (this.crowd.y[j] - core.y) ** 2 < HOME * HOME
    return (home ? this.guard : 1) * (1 - cover)
  }
  /** Somebody has fallen. */
  fell(i: number, def: UnitDef) {
    const { crowd } = this, side = crowd.side[i] === NEUTRAL ? NEUTRAL : crowd.home[i], by = crowd.by[i]
    this.witness?.fell(i)
    this.skills.fallen(i)
    if (by >= 0 && crowd.alive[by] === LIVING && crowd.side[by] !== crowd.side[i]) {
      if (crowd.kills[by] < 255) crowd.kills[by]++
      if (crowd.side[by] !== NEUTRAL) { this.ledger[crowd.side[by]][crowd.type[by] * 3 + 1] += def.power; if (side !== NEUTRAL) this.felled[crowd.side[by]][crowd.type[by] * UNITS.length + crowd.type[i]]++ }
      this.skills.killed(by)
    }
    if (side === NEUTRAL) {
      // Guards pay whoever attacks them.
      const site = this.contest.sites[crowd.post[i]]
      if (site) for (const s of [0, 1] as const) if (site.press[s] > 0) this.earn(s, def.power * BOUNTY * 1.6 / (site.press[0] > 0 && site.press[1] > 0 ? 2 : 1))
      return
    }
    const own = this.sides[side], foe = this.sides[1 - side]
    // Nobody pays for the little ones that come out of others.
    if (def.minor) return
    own.stats.lost++; own.stats.bled += def.power
    this.earn((1 - side) as Side, def.power * BOUNTY * (foe.mods.bounty + foe.scrap) * this.sky.bounty)
    if (own.gifted && own.race.gift.kind === 'clutch') own.eggs += def.power * own.race.gift.share
    if (own.gifted && own.race.gift.kind === 'fall') {
      // Whoever is made of molten rock bursts when it falls.
      const { damage, push } = own.race.gift, big = def.power ** .55
      own.heat = Math.min(1, own.heat + .04)
      this.cause = FALLING
      this.shots.blast(null, -2, side, crowd.duty[i], crowd.post[i], crowd.x[i], crowd.y[i], crowd.z[i] + .4, 1.1 + def.r * 1.3, damage * big * crowd.might(i), damage * big, push * Math.min(1.8, big * .6), .6, i)
      this.cause = PLAINLY
    }
    if (foe.gifted && foe.race.gift.kind === 'reap') {
      // Beaten enemies are melted down on the spot.
      const { share, reach } = foe.race.gift, near = crowd.friends(1 - side, crowd.x[i], crowd.y[i], reach).filter(j => crowd.hp[j] < crowd.max[j]).sort((a, b) => crowd.hp[a] / crowd.max[a] - crowd.hp[b] / crowd.max[b]).slice(0, 3)
      for (const j of near) { const before = crowd.hp[j]; crowd.mend(j, def.hp * share / near.length); this.witness?.mended(j, crowd.hp[j] - before, 'reap', i) }
      if (near.length) foe.heat = Math.min(1, foe.heat + .04)
    }
  }
  batter(s: Struct | undefined, amount: number, by: number, type = -1) {
    if (!s?.alive || !(amount > 0) || s.side === by || s.kind === 'core' && s.side === 1 && this.config.rift) return
    if (type >= 0 && by !== NEUTRAL) { amount *= this.sides[by].mods.raze; this.ledger[by][type * 3 + 2] += Math.min(amount, s.hp) }
    const harm = amount * (1 + Math.max(0, this.time - this.sky.storm) / 30 * .35)
    if (s.kind === 'core') this.toll[s.side as Side][type >= 0 ? type : UNITS.length] += Math.min(harm, s.hp)
    this.witness?.struck(s, Math.min(harm, s.hp), by, type)
    s.hp -= harm
    s.hurtAt = this.time
    if (s.hp <= 0) this.raze(s, by)
  }
  /** Splash on buildings. */
  shake(side: number, duty: number, post: number, x: number, y: number, r: number, damage: number, type = -1) {
    const list = duty === RAID ? this.besieged(post) : duty === HOLD || side === NEUTRAL ? [] : this.foes[side as Side]
    for (const s of [...list]) if (s.alive && s.side !== side && this.gap(s, x, y) < r) this.batter(s, damage, side, type)
  }
  private raze(s: Struct, by: number) {
    s.alive = false; s.hp = 0
    this.witness?.razed(s, by)
    if (s.kind === 'core') {
      if (this.winner === null) { this.winner = (1 - s.side) as Side; this.witness?.over(this.winner, this.burnt ? 'burnt' : 'core') }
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
    this.note('raze', s.x, s.y, s.side, s.r, s.level, s.def?.id ?? s.thing ?? 'turret', s.id)
    this.drop(s)
    if (s.kind === 'turret') this.contest.disarmed(s)
  }
  private drop(s: Struct) {
    s.alive = false
    // Without a radar nobody knows anything any more, and nobody is told to act on what was true a while ago.
    if (s.def?.role === 'radar' && s.side !== NEUTRAL) { const own = this.sides[s.side]; own.report = own.quarry = null; own.sweep = 0 }
    this.structs = this.structs.filter(o => o !== s); this.byId.delete(s.id)
    this.survey()
  }

  // ---- what tasks are about ----------------------------------------------------------------
  /** Puts up something a task is about. */
  erect(side: Owner, thing: string, x: number, y: number, r: number, hp: number, more: Partial<Pick<Struct, 'frail' | 'hp' | 'level' | 'site'>> = {}): Struct {
    const s = this.add({ side, kind: 'thing', thing, x, y, r, hp, ...more, max: hp })
    this.survey()
    return s
  }
  /** Takes something away without a fight, or gives it to somebody else. */
  clear(s: Struct) { if (s.alive) { s.alive = false; this.structs = this.structs.filter(o => o !== s); this.byId.delete(s.id); this.survey() } }
  hand(s: Struct, side: Owner) { s.side = side; this.survey() }
  /** The task has been done, or can no longer be done. */
  decide(winner: Side) { if (this.winner === null) { this.winner = winner; this.witness?.over(winner, 'task') } }

  // ---- buildings ---------------------------------------------------------------------------
  raiseTurret(site: Site, x: number, y: number, hp: number, place: number) {
    const turret = this.add({ side: site.owner, kind: 'turret', x, y, r: .95, hp, level: site.level, gun: armNumber(TURRET), batch: place, site: site.index })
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
  build(side: Side, id: string, x?: number, y?: number, crew = 0): Outcome {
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
    if (def.crews) this.sides[side].stats.camps.push(id)
    const s = this.place(side, def, spot[0], spot[1], 1, price)
    s.crew = def.crews?.[crew] ? crew : 0
    this.note('build', spot[0], spot[1], side, def.r, 0, id)
    this.witness?.built(s)
    return null
  }
  /** Without a price or a question, for set-ups and tests. */
  place(side: Side, def: BuildDef, x: number, y: number, level = 1, invested = def.cost): Struct {
    const s = this.add({ side, kind: def.kind, def, x, y, r: def.r, hp: def.hp * LEVEL_HP[level - 1] * this.sides[side].mods.build, level, invested, gun: def.gun ? armNumber(def.gun) : -1 })
    // A new camp sends its first squad quickly; a new tower needs half a breath.
    s.clock = def.crews ? periodOf(def, def.crews[0]) * .7 : def.gun ? def.gun.every * .5 : 0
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
    const max = s.kind === 'core' ? CORE_HP[s.level - 1] : s.def!.hp * LEVEL_HP[s.level - 1] * own.mods.build
    // A new level also patches up part of the damage.
    s.hp = Math.min(max, s.hp + max - s.max + max * .15); s.max = max
    this.note('upgrade', s.x, s.y, s.side, s.level, s.r, s.def?.id ?? 'core', s.id)
    this.witness?.raised(s)
    return null
  }
  refund(s: Struct) { return Math.round(s.invested * .5 * (.4 + .6 * s.hp / s.max)) }
  sell(s: Struct): Outcome {
    if (this.winner !== null) return 'over'
    if (!s.alive || !s.def || s.side === NEUTRAL) return 'unknown'
    this.sides[s.side].gold += this.refund(s)
    this.note('sell', s.x, s.y, s.side, s.r, 0, s.def.id, s.id)
    this.witness?.sold(s)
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
  /** The squad a camp is set to. */
  crewOf(s: Struct): Crew | undefined { return s.def?.crews?.[s.crew] }
  /** Changes a camp over to another of its squads. What it has gathered so far goes into the new one. */
  retool(s: Struct, crew: number): Outcome {
    if (this.winner !== null) return 'over'
    if (!s.alive || !s.def?.crews?.[crew] || s.side === NEUTRAL) return 'unknown'
    if (this.lacks('crews')) return 'closed'
    if (crew === (s.retool?.crew ?? s.crew)) return 'done'
    // Thinking better of it costs nothing.
    if (crew === s.crew) { s.retool = undefined; this.witness?.retooling(s, crew); return null }
    s.retool = { crew, left: RETOOL }; s.retoolAt = this.time; this.sides[s.side].stats.retools++
    this.note('retool', s.x, s.y, s.side, s.r, crew, s.def.id, s.id)
    this.witness?.retooling(s, crew)
    return null
  }
  /** What a building offers to learn right now, in order: research in halls, drills in camps. Finished ones are left out, and of a drill only the next rank shows. */
  projects(s: Struct): ResearchDef[] {
    if (s.side === NEUTRAL || !s.def) return []
    const { done } = this.sides[s.side], list = (s.def.research ?? (this.lacks('drill') ? [] : drillsAt(s.def))).map(id => researchById.get(id)!).filter(r => !done.has(r.id))
    return s.def.research ? list : list.filter(r => !r.after || done.has(r.after))
  }
  research(s: Struct, id: string): Outcome {
    if (this.winner !== null) return 'over'
    const project = researchById.get(id)
    if (!s.alive || !project || s.side === NEUTRAL || !s.def || !(s.def.research ?? drillsAt(s.def)).includes(id)) return 'unknown'
    if (project.drill && this.lacks('drill')) return 'closed'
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
    for (const [key, value] of Object.entries(project.mods ?? {}) as [keyof Mods, number][]) {
      const before = own.mods[key]
      own.mods[key] += value
      const grown = own.mods[key] / before
      if (key === 'build') for (const o of this.structs) if (o.side === s.side && o.kind !== 'core') { o.hp *= grown; o.max *= grown }
      if (key === 'hp') for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === s.side) { crowd.hp[i] *= grown; crowd.max[i] *= grown }
    }
    // Whoever is out there already has been listening in.
    if (project.radar) own.sees.add(project.radar)
    if (project.drill) { this.drills[own.side][unitIndex.get(project.drill.unit)!] = project.drill.rank; own.stats.drills++ }
    crowd.refit(own.side)
    this.note('learn', s.x, s.y, s.side, 0, 0, project.id, s.id)
    this.witness?.learned(s, project.id)
  }

  // ---- tactics -----------------------------------------------------------------------------
  /** Aimed ones go to the thickest crowd when no spot is given. */
  cast(side: Side, id: string, x?: number, y?: number): Outcome {
    if (this.winner !== null) return 'over'
    const own = this.sides[side], state = own.tactics.find(o => o.def.id === id), def = tacticById.get(id), before = this.falling.length, deed = this.casts + 1
    if (!state || !def) return 'unknown'
    if (state.charge < 1) return 'cooling'
    if (def.effect === 'strike' || def.effect === 'vortex') {
      if (x === undefined) { const crowd = this.crowd.densest(side, own.core.x, own.core.y, 999); if (!crowd) return 'nofoe'; [x, y] = crowd }
      if (def.effect === 'strike') this.strike(side, x, y!, def.area!, def.amount!, def.id, .7, 11, def.push)
      else this.fields.open({ side, duty: FRONT, post: -1, by: -1, x, y: y!, r: def.area!, until: this.time + def.seconds!, dps: def.amount! / def.seconds!, pull: 34, damage: def.amount! * .6, push: def.push ?? 9, deed })
    } else if (def.effect === 'drop') {
      [x, y] = this.behindFront(side, .02)
      this.falling.push({ at: this.time + .9, x, y, r: def.area!, damage: def.amount!, raze: 0, push: def.push ?? 8, side, id: def.id, troops: def.troops })
    } else if (def.effect === 'bastion') {
      [x, y] = side === 0 && this.config.dome ? this.field.at(this.config.dome, 0) : this.behindFront(side, .015)
      this.fields.raise({ side, x, y, r: def.area!, hp: def.amount!, until: this.time + def.seconds! })
    } else if (def.effect === 'frenzy') { own.frenzyUntil = this.time + def.seconds!; own.frenzyBy = def.amount!; x = own.core.x; y = own.core.y }
    else {
      this.deed = deed
      this.crowd.heal(side, def.amount!, true, 'tactic')
      this.deed = 0
      for (const s of this.structs) if (s.side === side && s.kind !== 'core') s.hp = Math.min(s.max, s.hp + s.max * .25)
      x = own.core.x; y = own.core.y
    }
    state.charge = 0; own.stats.tactics++; this.casts = deed
    for (let n = before; n < this.falling.length; n++) this.falling[n].deed = deed
    this.note('cast', x!, y!, side, def.area ?? 0, def.seconds ?? 0, id)
    this.witness?.cast(side, id, x!, y!, deed)
    return null
  }
  /** One blow from above, some seconds from now. Of nobody's side it hits both. */
  plunge(x: number, y: number, r: number, damage: number, raze: number, side: Owner, id: string, delay: number, push = 10) { this.falling.push({ at: this.time + delay, x, y, r, damage, raze, push, side, id }) }
  /** A rain of blows over a circle, one after the other. */
  strike(side: Side, x: number, y: number, area: number, damage: number, id: string, delay = .7, blows = 11, push = 10) {
    for (let n = 0; n < blows; n++) {
      const a = n * 2.399 + this.random(), d = area * .8 * Math.sqrt((n + .3) / blows)
      this.plunge(x + Math.cos(a) * d, y + Math.sin(a) * d, area * .46, damage * .42, damage * 1.6, side, id, delay + n * .11, push)
    }
  }
  /** Sets troops down around a spot; returns how many found room. */
  deploy(side: Side, troops: readonly { unit: string; count: number }[], x: number, y: number, wide: number, how: Coming = 'task', id = '') {
    const { rock } = this.field, own = this.sides[side], list: number[] = []
    let n = 0
    for (const { unit, count } of troops) {
      const rank = this.rankOf(side, unit)
      for (let k = 0; k < count && own.count < own.most; k++, n++) {
        const a = n * 2.399, d = wide * Math.sqrt(this.random()), px = Math.max(1, Math.min(W - 1, x + Math.cos(a) * d)), py = Math.max(1, Math.min(H - 1, y + Math.sin(a) * d)), free = !rock[(py | 0) * W + (px | 0)]
        list.push(this.crowd.spawn(unit, side, free ? px : x, free ? py : y, FRONT, -1, 0, 0, rank))
        own.stats.made++
      }
    }
    const there = list.filter(i => i >= 0)
    this.fight.form(there, x, y)
    this.witness?.group(how, side, there, -1, id)
    return n
  }
  /** Gear of troops that do not step straight out of a camp: that of the best camp of their kind. */
  rankOf(side: Side, unit: string) { return this.structs.reduce((best, s) => s.side === side && s.def?.crews && sendsOf(s.def).includes(unit) ? Math.max(best, s.level - 1) : best, 0) }
  /** A spot behind the own line where help can arrive: on the road where most of the army is. */
  private behindFront(side: Side, gap = .07): [number, number] {
    const { field, crowd } = this, dir = side ? -1 : 1, along = side ? Math.min(.92, Math.max(this.front + gap, .2)) : Math.max(.08, Math.min(this.front - gap, .8))
    const heads = field.half.map(() => 0), sums = field.half.map(() => 0)
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === side && crowd.duty[i] === FRONT) {
      const c = Math.min(H - 1, crowd.y[i] | 0) * W + Math.min(W - 1, crowd.x[i] | 0)
      if (field.open[c] && Math.abs(field.way[c] - along) < .06) { heads[field.road[c]]++; sums[field.road[c]] += field.aside[c] }
    }
    const road = heads.indexOf(Math.max(...heads)), off = heads[road] > 4 ? Math.max(-field.half[road] + 4, Math.min(field.half[road] - 4, sums[road] / heads[road])) : 0
    for (let k = 0; k < 14; k++) { const [x, y] = field.at(along - dir * k * .008, off, road); if (!field.rock[(y | 0) * W + (x | 0)]) return [x, y] }
    return field.at(along, 0, road)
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
    this.rain()
    this.towers()
    this.shots.step()
    this.fields.step()
    this.skills.step()
    this.fight.step()
    this.crowd.move()
    this.crowd.sweep()
    // Whoever only has to hold out has won once the gate is charged.
    if (this.config.hold && this.time >= this.config.hold && this.winner === null) { const { core } = this.sides[0]; this.winner = 0; this.note('lit', core.x, core.y, 0); this.witness?.over(0, 'hold') }
    for (const own of this.sides) own.salvo = false
  }
  /** Finds the front line: where the foremost tenth of each army stands. */
  private watch() {
    if (this.ticks % 15) return
    const { crowd } = this, { way, open } = this.field, lead = [.08, .92], parts = 120
    for (const side of [0, 1] as const) {
      const share = new Float32Array(parts + 1)
      let total = 0
      for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === side && crowd.duty[i] === FRONT && crowd.z[i] > -1) {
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
    this.front += ((lead[0] + lead[1]) / 2 - this.front) * .11
  }
  /** How far along a side's gift is, from 0 to 1. */
  gift(side: Side) {
    const own = this.sides[side], { gift } = own.race
    return Math.max(0, Math.min(1, gift.kind === 'clutch' ? own.eggs / gift.full : gift.kind === 'volley' ? 1 - (own.volleyAt - this.time) / gift.every : own.heat))
  }
  private economy() {
    const { contest } = this
    const worn = SHIELD[0] + (SHIELD[1] - SHIELD[0]) * Math.min(1, this.time / this.sky.storm)
    this.guard = worn + (1 - worn) * Math.max(0, Math.min(1, (this.time - this.sky.storm) / 150))
    for (const own of this.sides) {
      const { side } = own, gain = this.income(side) * STEP
      own.gold += gain; own.stats.earned += gain
      own.edge = own.sightline = own.scrap = own.cover = 0
      let speed = own.mods.tactic
      for (const site of contest.held(side, 'arsenal')) { own.edge += ARSENAL[site.level - 1].damage; own.sightline += ARSENAL[site.level - 1].reach }
      for (const site of contest.held(side, 'well')) speed += WELL[site.level - 1]
      for (const site of contest.held(side, 'salvage')) own.scrap += SALVAGE[site.level - 1]
      // Two shields never add up to a wall.
      for (const site of contest.held(side, 'aegis')) own.cover += AEGIS[site.level - 1] * (1 - own.cover)
      for (const tactic of own.tactics) tactic.charge = Math.min(1, tactic.charge + STEP / tactic.def.charge * speed)
      // ---- what the race does by itself
      const { gift } = own.race
      own.heat = Math.max(0, own.heat - STEP * .4)
      if (gift.kind === 'volley') {
        if (own.gifted && this.time >= own.volleyAt) { own.volleyAt = this.time + gift.every; own.salvo = true; this.note('volley', ...this.behindFront(side), side); this.witness?.gift(side, 'volley') }
      } else if (gift.kind === 'clutch' && own.gifted && own.eggs >= gift.full) {
        own.eggs -= gift.full
        const [ax, ay] = this.field.ahead[side], x = own.core.x + ax * (own.core.r + 1.5), y = own.core.y + ay * (own.core.r + 1.5)
        this.deploy(side, gift.troops, x, y, 4, 'eggs')
        this.note('hatch', x, y, side, gift.full)
        this.witness?.gift(side, 'clutch')
      }
    }
    if (this.time > this.sky.burning) {
      // The side that has been pushed back burns faster, so a stalemate still finds its winner.
      const lead = Math.max(.1, Math.min(.9, .5 + (this.front - .5) * 1.7)), [a, b] = this.sides
      for (const own of this.sides) { const harm = own.core.max * .0085 * (own.side ? lead : 1 - lead) * 2 * STEP; own.core.hp -= harm; this.toll[own.side][UNITS.length + 1] += harm }
      const fallen = a.core.hp / a.core.max <= b.core.hp / b.core.max ? a.core : b.core
      if (fallen.hp <= 0) { this.burnt = true; this.raze(fallen, 1 - (fallen.side as Side)); return }
    }
    for (const s of [...this.structs]) {
      if (s.side === NEUTRAL || !s.alive) continue
      if (s.kind !== 'core' && !s.frail && s.hp < s.max && this.time > s.hurtAt + REST) s.hp = Math.min(s.max, s.hp + s.max * MENDING * STEP)
      if (!s.def) continue
      if (s.project) {
        s.project.left -= STEP
        if (s.project.left <= 0) { const project = researchById.get(s.project.id)!; s.project = undefined; this.learn(s, project) }
      }
      if (s.def.crews) this.train(s, this.sides[s.side])
      else if (s.def.role === 'radar') this.scan(s, this.sides[s.side])
    }
  }
  /** One step of a radar's round. The report is as old as the last full round, and without a radar there is none. */
  private scan(s: Struct, own: SideState) {
    const { crowd } = this, fast = own.sees.has('sweep'), period = fast ? FAST_SWEEP : SWEEP, before = s.clock / period
    s.clock += STEP
    own.sweep = Math.min(1, s.clock / period)
    if (fast) {
      // Whoever sneaks about lights up when the ring passes over him. The ring is a metre deep, so nobody slips through between
      // two steps by walking towards it.
      const far = hyp(W, H), from = before * far - 1, to = own.sweep * far
      for (let i = 0; i < crowd.top; i++) if (crowd.cloak[i] && crowd.alive[i] === LIVING && crowd.side[i] !== own.side) { const d = hyp(crowd.x[i] - s.x, crowd.y[i] - s.y); if (d >= from && d < to) { if (crowd.unseen(i)) this.witness?.revealed(i, own.side); crowd.seenUntil[i] = this.time + EXPOSED } }
    }
    if (s.clock < period) return
    s.clock = 0; s.firedAt = this.time
    own.report = look(this, own.side, own.sees.has('forecast'))
    own.quarry = own.sees.has('mark') ? own.report.seen[0]?.klass ?? null : null
    own.stats.sweeps++
    this.note('sweep', s.x, s.y, own.side, own.report.heads, own.report.power, own.report.seen[0]?.klass ?? '', s.id)
    this.witness?.scanned(s, own.side)
  }
  /** Strength of all troops a side has on the field, without regard to their gear. */
  mouths(side: Side) { const heads = this.crowd.census[side]; let sum = 0; for (let k = 0; k < heads.length; k++) if (heads[k]) sum += heads[k] * UNITS[k].power; return sum }
  /** How much strength a side can feed, 0 without a limit. */
  rations(side: Side) { const { rations, core } = this.sides[side]; return rations?.[core.level - 1] ?? 0 }
  /** Whether it can feed so much more. */
  feeds(side: Side, more: number) { const limit = this.rations(side); return !limit || this.mouths(side) + more <= limit }
  /** How much more a camp sends thanks to captured gates. */
  private crowding(side: Side) { return this.contest.held(side, 'gate').reduce((sum, site) => sum + GATE[site.level - 1], 1) }
  /** A camp of level 1 to 4 sends whole squads faster and faster; everybody of a squad steps out together. */
  private train(s: Struct, own: SideState) {
    if (s.retool) {
      s.retool.left -= STEP
      if (s.retool.left > 0) return
      const before = s.crew
      s.crew = s.retool.crew; s.retool = undefined; s.carry = []
      this.witness?.retooled(s, before)
    }
    const def = s.def!, crew = def.crews![s.crew], period = periodOf(def, crew)
    s.clock += STEP * LEVEL_OUTPUT[s.level - 1] * this.crowding(own.side) * own.pace * s.hands
    if (s.clock < period) return
    const { troops } = crew, wanted = troops.map(({ count }, k) => count * own.mods.muster + (s.carry[k] ?? 0)), heads = wanted.map(n => Math.floor(n + 1e-6)), size = heads.reduce((a, b) => a + b, 0)
    if (own.count + size > own.most || !this.feeds(own.side, squadPower(crew))) { s.clock = period; return }
    s.clock -= period; s.batch++
    const order = this.contest.assign(own.side, s.special), [ax, ay] = this.field.ahead[own.side], list: number[] = []
    const x = order.gate?.x ?? s.x + ax * (s.r + .9), y = order.gate?.y ?? s.y + ay * (s.r + .9), files = Math.min(4, size)
    let n = 0
    troops.forEach(({ unit }, k) => {
      const type = unitIndex.get(unit)!, wide = Math.max(1.1, RADIUS[type] * 2.3)
      s.carry[k] = Math.max(0, wanted[k] - heads[k])
      for (let h = 0; h < heads[k]; h++, n++) {
        // Squads step out four abreast.
        const file = (n % 4 - (files - 1) / 2) * wide, row = -Math.floor(n / 4) * wide * .85 * (order.gate ? 1 : .4)
        list.push(this.crowd.spawn(type, own.side, x + ax * row - ay * file + (this.random() - .5) * .3, y + ay * row + ax * file + (this.random() - .5) * .3, order.duty, order.post, order.crew, Number(s.special), s.level - 1))
      }
    })
    const there = list.filter(i => i >= 0)
    if (order.duty === FRONT) this.fight.form(there, x, y)
    this.witness?.group(order.gate ? 'gate' : 'camp', own.side, there, s.id, crew.id)
    const [{ unit }] = troops
    own.stats.made += size
    this.note('squad', s.x, s.y, own.side, size, order.duty === MUSTER || order.duty === FRONT ? 0 : 1, unit, s.id)
    if (order.gate) this.note('gate', order.gate.x, order.gate.y, own.side, size, 0, unit, order.gate.index)
  }
  /** What falls from above. */
  private rain() {
    if (!this.falling.length) return
    const due = this.falling.filter(f => f.at <= this.time)
    if (!due.length) return
    this.falling = this.falling.filter(f => f.at > this.time)
    for (const f of due) {
      // A dome catches what falls onto it, but not the troops that come along.
      const dome = f.side === NEUTRAL ? undefined : this.fields.over(1 - f.side, f.x, f.y, 0)
      this.cause = TACTIC; this.deed = f.deed ?? 0
      if (dome) this.fields.strike(dome, f.damage * 1.6)
      else this.shots.blast(null, -3, f.side, FRONT, -1, f.x, f.y, .3, f.r, f.damage, f.raze, f.push, .75, -1)
      this.cause = PLAINLY; this.deed = 0
      this.note('strike', f.x, f.y, f.side, f.r, 0, f.id)
      if (f.troops) { this.deed = f.deed ?? 0; this.deploy(f.side as Side, f.troops, f.x, f.y, 4, 'tactic', f.id); this.deed = 0 }
    }
  }
  private towers() {
    for (const s of [...this.structs]) {
      if (s.gun < 0 || !s.alive) continue
      const gun = ARMS[s.gun]
      s.clock += STEP
      if (s.clock < gun.every) continue
      // Below zero stands a building instead of a body.
      this.author = -s.id
      const shot = this.shootFrom(s)
      this.author = 0
      if (!shot) { s.clock = gun.every - .12; continue }
      s.clock = Math.max(0, s.clock - gun.every); s.firedAt = this.time
    }
  }
  private readonly gunner: Origin = { side: 0, duty: 0, post: 0, by: -1, x: 0, y: 0, z: 0, might: 1, force: 1, grade: 0, raze: 1 }
  /** Fills in who shoots, for a building that aims at a spot. */
  private barrel(s: Struct, duty: number, post: number, might: number, raze = 1): Origin {
    const { gunner } = this, d = hyp(s.aimX - s.x, s.aimY - s.y) || 1, out = s.kind === 'core' ? 1.2 : s.r * .75
    return Object.assign(gunner, { side: s.side, duty, post, by: -1, x: s.x + (s.aimX - s.x) / d * out, y: s.y + (s.aimY - s.y) / d * out, z: SPOUT[s.kind], might, force: s.side === NEUTRAL ? 1 : this.sides[s.side].mods.force, grade: Math.min(3, s.level - 1), raze })
  }
  /** One shot from a building. Returns false when there is nothing to shoot at. */
  private shootFrom(s: Struct): boolean {
    const { crowd, shots } = this, gun = ARMS[s.gun]
    if (s.kind === 'turret') {
      const duty = s.side === NEUTRAL ? 3 : HOLD, foe = crowd.nearest(s.side, duty, s.site, s.x, s.y, gun.range, gun)
      if (foe < 0) return false
      this.point(s, crowd.x[foe], crowd.y[foe])
      shots.fire(s.gun, this.barrel(s, duty, s.site, TURRET_POWER[s.level - 1] * (s.side === NEUTRAL ? 1 : this.sides[s.side].mods.sites), 0), foe, null)
      return true
    }
    const side = s.side as Side, own = this.sides[side]
    if (s.kind === 'core') {
      const foe = crowd.nearest(side, FRONT, -1, s.x, s.y, gun.range + s.r, gun)
      if (foe < 0) return false
      this.point(s, crowd.x[foe], crowd.y[foe])
      const from = this.barrel(s, FRONT, -1, 1 + .16 * (s.level - 1), 0)
      if (gun.kind === 'swing') this.lash(s, from, foe); else shots.fire(s.gun, from, foe, null)
      return true
    }
    const def = s.def!.gun!, power = TOWER_POWER[s.level - 1] * own.mods.tower, raze = def.raze ? def.raze / def.damage : 1
    // Guns that fire fast pick shells and missiles out of the air first.
    if (s.def!.role === 'rapid' && this.random() < CATCH.luck) {
      const n = shots.incoming(side, s.x, s.y, CATCH.reach)
      if (n >= 0) { this.point(s, shots.x[n], shots.y[n]); shots.shootDown(n); this.note('tower', s.x, s.y, side, shots.x[n], shots.y[n], 'flak', s.id); return true }
    }
    const focus = s.special ? this.contest.focus(side) : null
    if (s.special && !focus) return false
    const duty = focus?.duty ?? FRONT, post = focus?.site.index ?? -1
    if (focus) {
      const { site } = focus
      if (hyp(site.x - s.x, site.y - s.y) > gun.range + RING) return false
      const foe = crowd.nearest(side, duty, post, site.x, site.y, RING + 9, gun), turret = duty === RAID ? site.turrets.find(o => o.alive && o.side !== side) : undefined
      if (foe < 0 && !turret) return false
      this.point(s, foe >= 0 ? crowd.x[foe] : turret!.x, foe >= 0 ? crowd.y[foe] : turret!.y)
      const at = foe >= 0 && (!turret || this.random() < .6) ? foe : -1
      return this.release(s, this.barrel(s, duty, post, power, Math.min(raze, 2.4)), at, at < 0 ? turret ?? null : null)
    }
    if (def.aim === 'camps' || def.aim === 'all' && this.random() < .45) {
      const target = this.victim(side)
      if (target) { this.point(s, target.x, target.y); return this.release(s, this.barrel(s, duty, post, power, raze), -1, target) }
    }
    if (gun.prey === 'air') {
      const foe = crowd.nearest(side, duty, post, s.x, s.y, gun.range * (1 + own.sightline), gun)
      if (foe < 0) return false
      this.point(s, crowd.x[foe], crowd.y[foe])
      return this.release(s, this.barrel(s, duty, post, power, raze), foe, null)
    }
    // Sticks to one part of the line for a while, so the fire looks and works like fire and not like rain.
    if (this.time > s.aimAt || !this.stillThere(s)) {
      const spot = crowd.densest(side, s.x, s.y, gun.range * (1 + own.sightline))
      if (!spot || spot[2] < .7) return false
      this.point(s, spot[0], spot[1]); s.aimAt = this.time + 1.3
    }
    const foe = crowd.nearest(side, duty, post, s.aimX + (this.random() - .5) * 3, s.aimY + (this.random() - .5) * 3, 5.5, gun)
    if (foe < 0) { s.aimAt = -1; return false }
    return this.release(s, this.barrel(s, duty, post, power, raze), foe, null)
  }
  /** The heart of a hive has no gun: it lashes out at whoever comes close and sweeps them away. */
  private lash(s: Struct, from: Origin, foe: number) {
    const { crowd } = this, gun = ARMS[s.gun], x = crowd.x[foe], y = crowd.y[foe], away = Math.atan2(y - s.y, x - s.x)
    let n = 0
    for (const j of [...crowd.around(s.side, FRONT, -1, x, y, 3.4)]) if (n++ < (gun.hits ?? 4)) { const a = away + (j % 5 - 2) * .22; crowd.harm(j, gun.damage * from.might, gun, s.side, -1, Math.cos(a), Math.sin(a), from.force) }
    this.note('tower', s.x, s.y, s.side as Side, x, y, gun.look, s.id)
  }
  private point(s: Struct, x: number, y: number) { s.aimX = x; s.aimY = y }
  private stillThere(s: Struct) { const { crowd } = this; return crowd.weight[1 - (s.side as Side)][crowd.cellAt(s.aimX, s.aimY)] > 0 }
  private release(s: Struct, from: Origin, foe: number, mark: Struct | null) {
    const { crowd } = this, gun = ARMS[s.gun]
    if (gun.kind === 'lob' && foe >= 0) {
      // A shell takes its time, so the gun aims where the crowd will be.
      const [x, y] = crowd.ahead((1 - from.side) as Side, crowd.x[foe], crowd.y[foe], 5, hyp(crowd.x[foe] - s.x, crowd.y[foe] - s.y) / (gun.speed ?? 30))
      this.shots.fire(s.gun, from, -1, null, x, y)
    } else this.shots.fire(s.gun, from, foe, mark)
    this.note('tower', s.x, s.y, from.side as Side, s.aimX, s.aimY, gun.look, s.id)
    return true
  }
  /** Which enemy building a siege gun takes on: the one that is shaken the most, so all of them bring down one after the other. Now and then a shot goes elsewhere. */
  private victim(side: Side): Struct | null {
    const foes = this.foes[side].filter(s => s.alive), list = foes.filter(s => s.kind !== 'core')
    if (!list.length) return foes[0] ?? null
    list.sort((a, b) => a.hp / a.max - b.hp / b.max)
    return list[this.random() < .82 ? 0 : Math.floor(this.random() * list.length)]
  }
}
export { BURNING, STORM } from './sky'
