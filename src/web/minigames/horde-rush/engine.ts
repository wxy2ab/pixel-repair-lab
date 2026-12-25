// The battle itself: waves pour in, camps send blocks out to meet them, bodies that touch wipe each other out, and whatever
// stands in the only way gets trampled. Everything advances in fixed steps from a seed, so a level always replays the same.
import { ACES, ACE_PLANS, DRILL, MORALE, PIT, aceStats, badge, recruit, runAces, runPits, type Ace, type Pit, type Walker } from './aces'
import { armed, blast, fireTowers, hurt, moveShots, runCore, runHero, runMines, runPools, type Pool, type Shot } from './combat'
import { ALLY, ALLY_AIR, CAP, Crowd, FOE, FOE_AIR, TOUCH_WALL } from './crowd'
import { BLOCKED, FlowField, SQUEEZE, SWAY, layRoute, nearestOn, plankDistance, straightRoute, type Box, type Point, type Route } from './ground'
import { waveAt, type Chief, type Group, type LevelDef } from './levels'
import { buildMap, coreCells, type BattleMap, type Gate } from './maps'
import { Rng, clamp } from './rng'
import { Squads, type Squad } from './squads'
import {
  BACK, COMMANDS, COMMAND_PLANS, COVER, CRACKS, DASH, DRUMS, FRONT, HOLD, LAIR, PIKES, ROUGH, SIDE, STANCES, STANCE_PLANS, SWEEP, commandLast, commandWait, edge, militia, surprise, type Command, type Stance,
} from './tactics'
import {
  CORE, HERO, LIMITS, MINE_PLANS, RESEARCH, RESEARCH_BY_ID, WALLS, WALL_PLANS, campStats, isCamp, isHall, isLab, isTower, labNeed, planOf, researchCost, researchTime,
  skillCost, studyPace, SKILL_RANKS, topLevel, towerStats, upgradeCost, type BuildKind, type CampStats, type Mine, type Research, type Studies, type TowerKind, type TowerStats, type Wall,
} from './tech'
import type { AceKind, CoverKind, FoeKind, Text, UnitDef } from './types'
import { UNITS, worth } from './units'
import { DRUM, harry, ignite, prowl, rage, type Omen } from './wrath'

export const DT = 1 / 30
const FIELD_CAP = 2800, TROOP_CAP = 2000, REFUND = .7
/** Raiders squeeze in even when the field is full. */
const BAND_CAP = 500
/** Siege engines get tougher twice as fast as everybody else, but only up to this strength: beyond it nothing would bring them down. */
const ENGINE_CAP = 1.7
/** What the secret of the crystal is worth. */
const WINDFALL = 999_999
/** How many camps may look for a new parade ground in one step. An ordinary battle never has that many; a map built full does. */
const SEARCHES = 20
/** Finding a place beside the road takes this many times as long as finding one before the door. */
const STATION = 5
/** Metres from the middle of the road at which troops are out of the way of whoever marches along it. */
const VERGE = 6.6
/** A block on its way home that is still within so many metres of where it was so many seconds ago is wedged in somewhere. */
const WEDGED = { step: 4, time: 12 }
/** Share of the last wave that has to be down before the horn has breath for another call. */
const HORN = .7
/** Share of its own bounty that is put on the head of a wave that is called early. */
const PLEDGE = .25
/** Raiders travel light: what is left of the usual bounty on their heads. Otherwise every raid that is beaten off would only make the defenders richer. */
const LOOT = .35
/** Seconds between the scouts' shout and a raid at the gate. */
export const WARNING = 9
/** Seconds militia wait for somebody to fight, so that they can be called to where a raid is about to pass. */
const LINGER = 8
/** Metres along the road from the core at which somebody coming through is a matter of seconds. */
export const BRINK = 26

/** How a spot lies to a road: at which metre of it, how far off, and on which side. */
interface Beside { at: number; far: number; left: boolean }
interface Verge extends Point, Beside { road: Route }
function beside(road: Route, x: number, z: number): Beside {
  const { index: at, distance: far } = nearestOn(road, x, z), a = Math.max(0, at - 1), c = Math.min(road.n - 1, at + 1)
  return { at, far, left: (x - road.x[at]) * (road.z[c] - road.z[a]) - (z - road.z[at]) * (road.x[c] - road.x[a]) > 0 }
}
/** Where troops could wait along a set of roads: first the places on the roads themselves, then those beside them. */
const VERGES = new WeakMap<Route[], Verge[][]>()

export interface Building {
  id: number
  kind: BuildKind
  x: number
  z: number
  half: number
  level: number
  /** 1 or 2 once a calling has been chosen. */
  spec: number
  skills: number[]
  hp: number
  max: number
  spent: number
  /** Seconds of building work left. */
  raise: number
  /** Where its door or muzzle looks. */
  turn: number
  tower: TowerStats | null
  breath?: TowerStats
  camp: CampStats | null
  cool: number
  /** Seconds since it last fired and since it was last hurt, and who dealt the last blow, unless the runners just trample it. */
  fired: number
  hurt: number
  bashed: FoeKind | null
  /** Camps: soldiers waiting inside, share of the next batch that is ready, and those still to come out into the column at the door. */
  stock: number
  ready: number
  out: number
  outTo: number
  /** Where its troops stand on parade, and the block that stands there. */
  post: Post | null
  posted: number
  /** The state of the ground when its door was last looked at. */
  looked: number
  guard: number
  /** Camps: their standing order, and the place the player has picked for it. Without an order they charge; without a place they find one. */
  stance?: Stance
  flag?: Point | null
  /** That order was given or that place picked by the player, so the stand-in leaves the camp alone. */
  ordered?: boolean
  /** The side the last block went round when it was told to flank. */
  wing?: number
  /** Labs: the study under way, and those that are paid for and wait their turn. */
  study: { id: string; left: number; total: number } | null
  next: string[]
}
/** Room for one block in ranks: the middle of its front, the way it looks, and its size. Those who hold have a tower before them: `pass` is the spot on the road beside it, and nobody is game for them before he has come past it. */
export interface Post { x: number; z: number; dx: number; dz: number; files: number; rows: number; pass?: Point }
/** `hurt` counts the seconds since the last blow, and `push` tells from which of its two sides the blows come. */
export interface WallPiece { id: number; x: number; z: number; c: number; s: number; grade: number; hp: number; max: number; hurt: number; push: number }
export interface MineState { id: number; kind: Mine; x: number; z: number; arm: number; fuse: number }
export interface Hero extends Walker {
  hp: number
  max: number
  away: number
  cool: number
  /** Direction held on the keyboard. */
  px: number
  pz: number
  fired: number
  work: Work[]
  workT: number
}
export type Work = { do: 'wall'; x: number; z: number; c: number; s: number; grade: number } | { do: 'mine'; x: number; z: number; kind: Mine }
export type Phase = 'ready' | 'playing' | 'won' | 'lost'
/** A battle under way, small enough to keep in the browser. */
export interface Saved {
  v: 1
  /** Number of the map it is fought on. Missing in battles kept before that was noted. */
  map?: number
  waves: number
  wave: number
  nextIn: number
  clock: number
  gold: number
  rng: number
  core: [hp: number, max: number, cracks?: number]
  hero: [hp: number, away: number]
  studies: Studies
  tally: Battle['tally']
  queue: Waiting[]
  buildings: (Pick<Building, 'id' | 'kind' | 'x' | 'z' | 'level' | 'spec' | 'skills' | 'hp' | 'spent' | 'raise' | 'turn' | 'stock' | 'ready' | 'study' | 'stance' | 'flag' | 'ordered'> & { /** Missing in battles kept before studies could be lined up. */ next?: string[] })[]
  walls: number[][]
  mines: [Mine, number, number][]
  /** Missing in battles kept before the horn and the commands. */
  purses?: Battle['purses']
  wait?: Battle['wait']
  /** Missing as long as nobody has been called to the command tent: those who have, with their health, the seconds until they are back and those until they can use their skill again. */
  aces?: { kind: AceKind; hp: number; away: number; wait: number; manual?: boolean }[]
  pits?: [x: number, z: number, room: number, whole: number][]
}
/** A block that has not come through its gate yet. A raid picks its way in only when the scouts have seen it, and that may be a side path: those are counted on from the gates. */
export type Waiting = Group & { due: number; wave: number; raid?: boolean; seen?: boolean }
/** Something for the screen and the speakers. The engine never reads these back. */
export interface Fx { k: string; id?: number; x: number; z: number; y?: number; x2?: number; z2?: number; y2?: number; r?: number; a?: number; n?: number; kind?: string; /** Whose blow it was. */ by?: FoeKind; pts?: number[]; vx?: number; vz?: number; side?: number; level?: number; spec?: number; tower?: TowerKind }
export interface Boss extends Chief { i: number; hp: number; max: number; wave: number }

const SHELTER: Record<CoverKind, number> = { shields: 1, ward: 1, vehicle: 1 }
const BLOW = .1, BIG_BLOW = .2
/** A building that is left alone this many seconds is patched up again, by this share of its strength each second. */
const CALM = 7, PATCH = .022
/** Harm to a building in the only way, as a multiple of what the same body does to a wall. Few houses outlast one wave. */
const TRAMPLE = 8
/** What each body behind adds to those who tear at a wall, as a share of its own strength. A crowd is through sooner than a handful. */
const PUSH = .35
/** The horde keeps this close to the middle of its road, two blocks abreast included. */
const BAND = 9.5

export class Battle {
  readonly map: BattleMap
  readonly crowd: Crowd
  readonly squads: Squads
  readonly rng: Rng
  /** Distances to the core for the horde, round the buildings but straight through the walls. */
  readonly toCore: FlowField
  phase: Phase = 'ready'
  clock = 0
  gold: number
  /** `cracks` counts how often the crystal has cracked, twice at the most. */
  core: { hp: number; max: number; cool: number; hurt: number; fired: number; cracks: number }
  /** Waves sent so far, and seconds to the next. */
  wave = 0
  nextIn: number
  queue: Waiting[] = []
  /** Gold on the heads of waves that were called early. It is paid out once they are beaten back. */
  purses: { wave: number; gold: number; whole: number; lost: number }[] = []
  /** Seconds until each command can be given again. */
  wait: Record<Command, number> = { focus: 0, drums: 0, militia: 0 }
  /** Where the signal flag points, and how long the drums go on. */
  focus: (Point & { r: number; left: number }) | null = null
  drums = 0
  /** The four specialists, hired or not, and for how many seconds what they do still goes on: soldiers near the drummer take heart, camps are drilled, towers live their golden age. */
  aces: Ace[] = ACES.map(recruit)
  morale = 0
  drill = 0
  golden = 0
  pits: Pit[] = []
  /** Metres the foremost foe still has to go. */
  closest = Infinity
  buildings: Building[] = []
  walls: WallPiece[] = []
  mines: MineState[] = []
  pools: Pool[] = []
  shots: Shot[] = []
  /** Blows of the horde's giants that are about to land. */
  omens: Omen[] = []
  studies: Studies = {}
  hero: Hero
  /** Ways the horde would take right now, one per gate. */
  roads: Route[]
  /** The same for the side paths. */
  sides: Route[] = []
  fx: Fx[] = []
  /** `field` is the part of the gold spent that went into walls and mines. */
  tally = {
    slain: 0, byTroops: 0, byTowers: 0, fallen: 0, trained: 0, leaked: 0, spent: 0, field: 0, built: 0, razed: 0, walls: 0, mines: 0, early: 0, most: 0,
    leaks: {} as Partial<Record<FoeKind, number>>, kinds: {} as Partial<Record<FoeKind, number>>, sources: {} as Record<string, number>,
    mini: 0, major: 0, heroFalls: 0, peakTroops: 0, research: 0, masters: 0, cleared: 0, breaches: [] as number[],
    /** Foes struck down by soldiers in the cover of a tower, from the side, from behind and by the first blow of an ambush, commands given, and raids met. */
    guarded: 0, flanked: 0, behind: 0, sprung: 0, commands: 0, raids: 0,
    /** How often the specialists have used their skills, and how many of them have fallen. */
    feats: 0, aceFalls: 0,
    /** When the crystal cracked, and who had done it the most harm by then. The last entry of a lost battle is its end. */
    rifts: [] as { wave: number; kind: FoeKind }[],
  }
  /** Goes up whenever the panels need to look again. */
  revision = 0
  /** Harm on its way to each body, so that towers do not all shoot the same one. */
  readonly doom = new Float32Array(CAP)
  /** What nearby holy light lends to each defender. */
  readonly boonAtk = new Float32Array(CAP)
  readonly boonHp = new Float32Array(CAP)
  readonly boonBack = new Float32Array(CAP)
  /** Defenders within reach of a tower. */
  readonly covered = new Uint8Array(CAP)
  private lanes: { id: number; t: number; x: number; z: number; version: number; field: FlowField }[] = []
  private camps = new Map<number, CampStats>()
  private seq = 1
  private tick = 0
  private seen = -1
  /** Foes that each camp with orders to hold or to lie in wait may go for right now, and the camps whose ambush is about to fall on somebody's back. */
  private games = new Map<number, Squad[]>()
  private ripe = new Map<number, Squad[]>()
  /** What blows are worth, worked out afresh whenever something has been learnt. */
  private lore: { of: Studies | null; edges: ReturnType<typeof edge>[] } = { of: null, edges: [] }
  private priced = { wave: -1, heads: 1, gold: 0 }
  /** Where the last raid came in. */
  private raided = -1
  /** What each kind of foe has done to the core since it last cracked. */
  private harm: Partial<Record<FoeKind, number>> = {}
  /** Seconds since somebody last tore at a wall, counted down. */
  private siegeT = 0
  private wallsDirty = false

  constructor(readonly level: LevelDef) {
    this.map = buildMap(level.map)
    // Raiders on the gentler levels do not know the side paths yet.
    if (level.tier < 2) this.map.trails = []
    this.rng = new Rng(level.map.seed * 104729 + level.id)
    this.crowd = new Crowd(this.map.ground)
    this.squads = new Squads(this.crowd, this.map.ground)
    this.toCore = new FlowField(this.map.w, this.map.h)
    this.roads = this.map.roads
    this.gold = level.gold
    this.nextIn = level.prep
    this.core = { hp: CORE.hp, max: CORE.hp, cool: 0, hurt: 9, fired: 9, cracks: 0 }
    this.hero = { i: -1, hp: 0, max: HERO.hp, away: 0, cool: 0, route: null, ri: 0, seen: 0, lx: 0, lz: 0, stuck: 0, px: 0, pz: 0, fired: 9, work: [], workT: 0 }
    this.refreshWays()
    this.callHero()
  }

  // ---- what the player may do ------------------------------------------------------------------------------------------

  get unlimited() { return !!this.level.loop }
  get cleared() { return this.tally.cleared }
  get bosses(): Boss[] {
    const out: Boss[] = []
    for (const q of this.squads.list) if (q.chief && q.count) {
      const i = q.slots.find(j => j >= 0)
      if (i !== undefined) out.push({ ...q.chief, i, wave: q.wave + 1, hp: this.crowd.hp[i], max: this.crowd.maxHp[i] })
    }
    return out
  }
  start() { if (this.phase === 'ready') { this.phase = 'playing'; this.revision++ } }
  /** Let waves overlap in the field, but never build an unbounded queue of unpaid-for arrivals. */
  private get backedUp() { return this.unlimited && this.queue.some(g => g.wave < this.wave - 1) }
  /** Everybody the horde still has in the field or on the way in. */
  get afoot() { let n = this.crowd.count[FOE] + this.crowd.count[FOE_AIR]; for (const g of this.queue) n += g.count + (g.vehicle ? 1 : 0); return n }
  /** Heads and bounty of a wave, its raid included. */
  private price(wave: number) {
    if (this.priced.wave !== wave) {
      const { level } = this
      let heads = 0, gold = level.waveGold(wave + 1)
      for (const [groups, share] of [[waveAt(level, wave), 1], [level.raid?.(wave) ?? [], LOOT]] as const) for (const g of groups) {
        heads += g.count + (g.vehicle ? 1 : 0)
        gold += (g.count * UNITS[g.kind].bounty + (g.vehicle ? UNITS[g.vehicle].bounty : 0)) * level.bounty(wave) * share
      }
      this.priced = { wave, heads: Math.max(1, heads), gold }
    }
    return this.priced
  }
  /** What is on a foe's head. */
  private bounty(d: UnitDef, q: Squad | undefined) { return d.bounty * this.level.bounty(q?.wave ?? this.wave - 1) * (q?.raider ? LOOT : 1) }
  /** Breath in the war horn, from 0 to 1. It comes back as the last wave is beaten down. */
  get horn() { return this.wave ? clamp((1 - this.afoot / this.price(this.wave - 1).heads) / HORN, 0, 1) : 1 }
  /** Blows the horn: the next wave comes right away, with a price on its head. Tells how much it is. */
  callWave() {
    if (this.phase !== 'playing' || (!this.unlimited && this.wave >= this.level.waves.length) || this.nextIn < .5 || this.backedUp || this.horn < 1) return 0
    const gold = this.callBonus()
    if (gold) this.purses.push({ wave: this.wave, gold, whole: this.price(this.wave).gold, lost: 0 })
    this.tally.early++
    this.nextIn = 0
    this.emit({ k: 'horn', x: this.map.core.x, z: this.map.core.z, n: gold })
    return gold
  }
  /** What the next wave would bring if it were called now: a share of its own bounty, so the small ones at the start bring little. */
  callBonus() {
    if (!this.wave || !this.unlimited && this.wave >= this.level.waves.length) return 0
    const worth = Math.min(40 * this.level.callRate, this.price(this.wave).gold * PLEDGE)
    return Math.round(worth * Math.min(1, this.nextIn / 40))
  }
  /** The secret of the crystal in the corner: more gold than a battle can use up. */
  windfall() {
    if (this.phase === 'won' || this.phase === 'lost') return 0
    this.gold += WINDFALL
    return WINDFALL
  }

  // ---- how the troops fight -------------------------------------------------------------------------------------------

  /** Whether the troops have learnt to follow an order. */
  knows(s: Stance) { const { study } = STANCE_PLANS[s]; return !study || (this.studies[study] ?? 0) > 0 || !!this.level.stances?.includes(s) }
  /** The order a camp really follows. */
  stanceOf(b: Building): Stance { return b.stance && b.camp && !UNITS[b.camp.unit].air && this.knows(b.stance) ? b.stance : 'charge' }
  private stationed(b: Building) { return this.stanceOf(b) !== 'charge' }
  /** Gives a camp a standing order. Those already in the field hear it at once. The stand-in says that it is not the player who gives it. */
  order(id: number, stance: Stance, byHand = true) {
    const b = this.byId(id)
    if (!b?.camp || UNITS[b.camp.unit].air || !STANCES.includes(stance) || !this.knows(stance)) return false
    b.ordered = byHand
    if (this.stanceOf(b) === stance) return true
    b.stance = stance
    this.resettle(b)
    return true
  }
  /** The same for every camp on the ground. Tells how many there are. */
  orderAll(stance: Stance) { return this.buildings.reduce((n, b) => n + (b.camp && this.order(b.id, stance) ? 1 : 0), 0) }
  /** Plants the flag where a camp is to hold or to lie in wait, or takes it back so that the troops find a place themselves. */
  plant(id: number, at: Point | null, byHand = true) {
    const b = this.byId(id), wanted = !!at
    if (at) at = this.footing(at.x, at.z)
    if (!b?.camp || UNITS[b.camp.unit].air || wanted && !at) return false
    b.ordered = byHand
    b.flag = at
    if (at && !this.stationed(b)) b.stance = 'hold'
    this.resettle(b)
    if (at) this.emit({ k: 'flag', x: at.x, z: at.z })
    return true
  }
  private resettle(b: Building) {
    b.post = null
    b.posted = -1
    for (const q of this.squads.list) if (q.side && q.home === b.id) { q.think = 0; q.target = 0; q.tie = this.tie(b); q.lurks = false; q.wing = 0 }
    this.revision++
  }
  /** Blocks from different camps may close up into one as long as nobody has to go back to a place of his own. */
  private tie(b: Building, wing = 0) { return this.stationed(b) ? this.stanceOf(b) + b.id + ':' + wing : 'charge' }

  /** Camps the fortress can feed, and how fast all of them train when there are more. */
  get fed() { return LIMITS.camps + (this.studies.supply ?? 0) }
  get mouths() { return this.buildings.reduce((n, b) => n + (b.camp ? 1 : 0), 0) }
  get rations() { return Math.min(1, this.fed / Math.max(1, this.mouths)) }

  /** Whether a command is known here, and how far it has recovered since it was last given, from 0 to 1. */
  can(k: Command) { return (this.level.commands ?? COMMANDS).includes(k) }
  readiness(k: Command) { return this.wait[k] > 0 ? 1 - this.wait[k] / commandWait(k, this.studies) : 1 }
  /** Gives a command, at a spot on the ground if it needs one. */
  give(k: Command, x = 0, z = 0) {
    if (this.phase !== 'playing' || !this.can(k) || this.wait[k] > 0 || k === 'focus' && !this.guns(x, z) || k === 'militia' && !this.sally(x, z)) return false
    if (k === 'focus') this.focus = { x, z, r: COMMAND_PLANS.focus.radius, left: commandLast(k, this.studies) }
    if (k === 'drums') this.drums = commandLast(k, this.studies)
    this.wait[k] = commandWait(k, this.studies)
    this.tally.commands++
    const { core } = this.map, at = COMMAND_PLANS[k].aimed ? { x, z } : core
    this.emit({ k: 'order', x: at.x, z: at.z, r: COMMAND_PLANS[k].radius, kind: k, n: commandLast(k, this.studies) })
    this.revision++
    return true
  }
  /** How many towers can reach a spot. */
  guns(x: number, z: number) { return this.buildings.reduce((n, o) => n + (o.tower && o.raise <= 0 && Math.hypot(o.x - x, o.z - z) < armed(this, o.tower).range ? 1 : 0), 0) }
  /** Where the tunnel of the militia could come up nearest to a spot, if it can do so at all. */
  tunnel(px: number, pz: number): Point | null {
    const at = this.footing(px, pz)
    return at && this.map.gates.some(g => Math.hypot(g.x - at.x, g.z - at.z) < 9) ? null : at
  }
  /** The open ground next to a spot, unless it is too far away. */
  private footing(px: number, pz: number): Point | null {
    const { w } = this.map, c = this.openCell(px, pz), x = c % w + .5, z = Math.floor(c / w) + .5
    return c < 0 || Math.hypot(x - px, z - pz) > 4 ? null : { x, z }
  }
  /** Whether an ambush has nowhere to hide near its flag and has to stand in the road. */
  bare(id: number) {
    const b = this.byId(id), p = b?.camp && b.flag && this.stanceOf(b) === 'ambush' ? this.station(b, null) : null
    return !!p && this.byRoad(p.x, p.z).far < VERGE * .6
  }
  /** Whether a flag could stand somewhere. */
  canPlant(x: number, z: number) { return !!this.footing(x, z) }
  /** A band of militia climbs out of the ground, looking at the nearest foe. */
  private sally(px: number, pz: number) {
    const { ground } = this.map, at = this.tunnel(px, pz)
    if (!at) return false
    const { x, z } = at
    const def = UNITS.footman, m = militia(Math.max(0, this.wave - 1), this.studies), { count } = this.crowd
    if (count[0] + count[1] + count[2] + count[3] + m.count >= CAP) return false
    const foe = this.crowd.nearest(FOE, x, z, 16), up = this.upRoad(x, z)
    let dx = foe < 0 ? up.dx : this.crowd.x[foe] - x, dz = foe < 0 ? up.dz : this.crowd.z[foe] - z
    const l = Math.hypot(dx, dz) || 1
    dx /= l; dz /= l
    const depth = Math.ceil(m.count / m.files) * def.gapR / 2, fx = ground.inside(x + dx * depth, z + dz * depth) ? depth : 0
    const q = this.squads.make(def, x + dx * fx, z + dz * fx, dx, dz, straightRoute(x + dx * fx, z + dz * fx, x + dx * 9, z + dz * 9), m.files, { mode: 'charge', speed: def.speed * 1.1, rem: 1e5, tie: 'levy', levy: commandLast('militia', this.studies) })
    for (let k = 0; k < m.count; k++) {
      const i = this.crowd.add(def, x, z, Math.atan2(dx, dz), q.id, def.hp * m.hp, def.atk * m.atk, def.speed * 1.1)
      if (i < 0) break
      this.boonAtk[i] = this.boonHp[i] = this.boonBack[i] = this.covered[i] = 0
      this.squads.join(q, i)
    }
    this.squads.settle(q)
    q.think = LINGER
    return true
  }
  private runCommands(dt: number) {
    for (const k of COMMANDS) if (this.wait[k] > 0 && (this.wait[k] -= dt) <= 0) { this.wait[k] = 0; this.revision++; this.emit({ k: 'rested', x: this.map.core.x, z: this.map.core.z, kind: k }) }
    if (this.focus && (this.focus.left -= dt) <= 0) this.focus = null
    if (this.drums <= 0) return
    this.drums -= dt
    const { n, alive, layer, slowK, slowT } = this.crowd
    for (let i = 0; i < n; i++) if (alive[i] && layer[i] & 1 && !this.solo(i)) { slowK[i] = DRUMS.haste; slowT[i] = .1 }
  }

  has(kind: BuildKind) { return this.level.open.includes(kind) || (this.studies[`open-${kind}`] ?? 0) > 0 }
  hasWall(wall: Wall) { return this.level.walls.includes(wall) || (this.studies[`wall-${wall}`] ?? 0) > 0 }
  hasMine(mine: Mine) { return this.level.mines.includes(mine) || (this.studies[`mine-${mine}`] ?? 0) > 0 }
  studiesFor(lab: 'workshop' | 'university') { return RESEARCH.filter(r => r.lab === lab && this.level.studies(r) && !(r.unlocks && this.level.open.includes(r.unlocks)) && !(r.wall && this.level.walls.includes(r.wall)) && !(r.mine && this.level.mines.includes(r.mine))) }
  get wallLimit() { return LIMITS.walls + 8 * (this.studies['wall-count'] ?? 0) }
  get mineLimit() { return LIMITS.mines + 2 * (this.studies['mine-count'] ?? 0) }

  /** Buildings sit on whole cells. */
  snap(x: number, z: number): Point { return { x: Math.floor(x) + .5, z: Math.floor(z) + .5 } }
  /** Whether a building fits, and what the horde will do about it. */
  canPlace(kind: BuildKind, x: number, z: number): { ok: boolean; why?: 'edge' | 'water' | 'taken' | 'core' | 'gate' | 'foes' | 'limit' | 'single' } {
    const half = planOf(kind).size / 2, { ground, core, gates } = this.map
    if (x - half < .4 || z - half < 1 || x + half > this.map.w - .4 || z + half > this.map.h - .4) return { ok: false, why: 'edge' }
    if (Math.abs(x - core.x) < half + 3.4 && Math.abs(z - core.z) < half + 3.4) return { ok: false, why: 'core' }
    if (gates.some(g => Math.abs(x - g.x) < half + 5 && Math.abs(z - g.z) < half + 5)) return { ok: false, why: 'gate' }
    for (let j = z - half + .5; j < z + half; j++) for (let i = x - half + .5; i < x + half; i++) {
      const c = ground.cell(i, j)
      if (ground.occ[c]) return { ok: false, why: 'taken' }
      if (ground.natural[c] < .2) return { ok: false, why: 'water' }
    }
    if (this.walls.some(w => Math.abs(w.x - x) < half + 1.4 && Math.abs(w.z - z) < half + 1.4 && boxTouchesWall(x, z, half, w))) return { ok: false, why: 'taken' }
    if (this.crowd.around(FOE, x, z, half)) return { ok: false, why: 'foes' }
    if (isLab(kind) && this.buildings.filter(b => b.kind === kind).length >= LIMITS.labs) return { ok: false, why: 'limit' }
    if (isHall(kind) && this.buildings.some(b => b.kind === kind)) return { ok: false, why: 'single' }
    return { ok: true }
  }
  private guess = { key: '', result: 'clear' as 'clear' | 'detour' | 'crushed' }
  /** Tells the player beforehand whether a building would stand clear of the horde, send it another way or be trampled. */
  foresee(kind: BuildKind, x: number, z: number) {
    const key = `${kind}:${x}:${z}:${this.map.ground.version}`
    if (this.guess.key === key) return this.guess.result
    const half = planOf(kind).size / 2, { ground, core, gates, w } = this.map
    const box: Box = { id: -1, x, z, hx: half, hz: half }
    let result: 'clear' | 'detour' | 'crushed' = 'clear'
    const beside = this.roads.some(r => nearestOn(r, x, z).distance < half * 1.42 + SQUEEZE), now = gates.map(g => this.toCore.path(g.x, g.z))
    if (beside || now.some(way => way.some(c => ground.apart(box, c) < SWAY))) {
      const field = this.spare
      field.run(ground.costWith(box), coreCells(ground, core))
      for (const [k, g] of gates.entries()) {
        const way = field.path(g.x, g.z)
        if (way.some(c => ground.under(box, c))) result = 'crushed'
        // Even a building that stands clear of the road can tip the scales between two ways that are about as long.
        else if (result === 'clear' && (beside || way.some(c => now[k].every(o => Math.hypot(o % w - c % w, Math.floor(o / w) - Math.floor(c / w)) > 4)))) result = 'detour'
      }
    }
    this.guess = { key, result }
    return result
  }
  private spare = new FlowField(1, 1)

  build(kind: BuildKind, px: number, pz: number): Building | null {
    const { x, z } = this.snap(px, pz), plan = planOf(kind)
    if (!this.has(kind) || this.gold < plan.cost || this.phase === 'won' || this.phase === 'lost' || !this.canPlace(kind, x, z).ok) return null
    this.gold -= plan.cost
    this.tally.spent += plan.cost
    this.tally.built++
    const b: Building = {
      id: this.seq++, kind, x, z, half: plan.size / 2, level: 1, spec: 0, skills: [], hp: 0, max: 0, spent: plan.cost, raise: this.phase === 'ready' ? .4 : 1.4,
      turn: 0, tower: null, camp: null, cool: 0, fired: 9, hurt: 9, bashed: null, stock: 0, ready: .35, out: 0, outTo: 0, post: null, posted: -1, looked: -1, guard: 0, study: null, next: [],
      stance: this.custom,
    }
    this.buildings.push(b)
    this.map.ground.addBox({ id: b.id, x, z, hx: b.half, hz: b.half })
    this.retune(b)
    b.hp = b.max
    this.refreshWays()
    b.turn = this.doorSide(b)
    this.emit({ k: 'build', x, z, kind })
    this.revision++
    return b
  }
  byId(id: number) { return this.buildings.find(b => b.id === id) }
  /** The order the last camp on the ground was given. A new one starts with the same. */
  private get custom(): Stance {
    for (let k = this.buildings.length - 1; k >= 0; k--) { const b = this.buildings[k]; if (b.camp && !UNITS[b.camp.unit].air) return this.stanceOf(b) }
    return 'charge'
  }
  /** The camp's or tower's numbers after everything that has been learnt. */
  private retune(b: Building) {
    const was = b.max
    b.max = Math.round(planOf(b.kind).hp * (1 + .35 * (b.level - 1)) * (1 + .22 * (this.studies.masonry ?? 0)))
    if (was) b.hp = Math.min(b.max, b.hp + Math.max(0, b.max - was))
    if (isTower(b.kind)) b.tower = towerStats(b.kind, b.level, b.spec, b.skills, this.studies)
    if (isCamp(b.kind)) { b.camp = campStats(b.kind, b.level, b.spec, b.skills, this.studies); this.camps.set(b.id, b.camp) }
  }
  upgradePrice(b: Building) { return b.level < topLevel(b.kind) ? upgradeCost(b.kind, b.level) : Infinity }
  /** The next plain level; the fifth needs a calling, 1 or 2. */
  upgrade(id: number, calling = 0) {
    const b = this.byId(id)
    if (!b || b.raise > 0) return false
    const price = this.upgradePrice(b)
    if (this.gold < price || (b.level === 4 && !isLab(b.kind) && calling !== 1 && calling !== 2)) return false
    this.gold -= price
    b.spent += price
    this.tally.spent += price
    b.level++
    if (isHall(b.kind)) for (const a of this.aces) this.fit(a)
    if (b.level === 5) { this.tally.masters++; b.spec = calling; b.skills = planSkills(b).map(() => 0) }
    this.retune(b)
    this.emit({ k: 'upgrade', x: b.x, z: b.z, n: b.level, kind: b.kind })
    this.revision++
    return true
  }
  train(id: number, skill: number) {
    const b = this.byId(id)
    if (!b?.spec || b.skills[skill] === undefined || b.skills[skill] >= SKILL_RANKS) return false
    const price = skillCost(b.kind, b.skills[skill] + 1)
    if (this.gold < price) return false
    this.gold -= price
    b.spent += price
    this.tally.spent += price
    b.skills[skill]++
    this.retune(b)
    this.emit({ k: 'upgrade', x: b.x, z: b.z, n: 5, kind: b.kind })
    this.revision++
    return true
  }
  /** What a building brings when it is taken down. Studies that are not finished are paid back in full. */
  refund(b: Building) { return Math.round(b.spent * REFUND * (.4 + .6 * b.hp / b.max)) + this.owed(b) }
  sell(id: number) {
    const b = this.byId(id)
    if (!b) return 0
    const back = this.refund(b)
    this.gold += back
    this.emit({ k: 'sell', x: b.x, z: b.z, kind: b.kind, n: back })
    this.drop(b)
    return back
  }
  private drop(b: Building) {
    this.buildings.splice(this.buildings.indexOf(b), 1)
    // Its people have nobody left to give them orders, so they charge like everybody else who has none.
    for (const q of this.squads.list) if (q.side && q.home === b.id && !q.levy) { q.tie = 'charge'; q.wing = 0; q.lurks = false }
    this.map.ground.removeBox(b.id)
    this.refreshWays()
    this.revision++
  }

  /** Ranks of a study that are paid for but not learnt yet. */
  pending(id: string) { return this.buildings.reduce((n, b) => n + (b.study?.id === id ? 1 : 0) + b.next.filter(k => k === id).length, 0) }
  /** What keeps a lab from taking on one more rank of a study, if anything does. One lab at a time deals with the ranks of a study. */
  studyBar(b: Building, r: Research): 'done' | 'elsewhere' | 'level' | 'full' | null {
    const rank = (this.studies[r.id] ?? 0) + this.pending(r.id) + 1
    if (rank > r.max) return 'done'
    if (this.buildings.some(o => o !== b && (o.study?.id === r.id || o.next.includes(r.id)))) return 'elsewhere'
    return b.level < labNeed(r, rank) ? 'level' : b.study && b.next.length >= LIMITS.studies ? 'full' : null
  }
  /** Pays for one more rank of a study. It starts at once, or waits until those before it are done. */
  study(labId: number, id: string) {
    const b = this.byId(labId), r = RESEARCH_BY_ID.get(id)
    if (!b || !r || b.kind !== r.lab || b.raise > 0 || !this.studiesFor(r.lab).includes(r) || this.studyBar(b, r)) return false
    const price = researchCost(r, (this.studies[id] ?? 0) + this.pending(id) + 1)
    if (this.gold < price) return false
    this.gold -= price
    this.tally.spent += price
    if (b.study) b.next.push(id)
    else this.takeUp(b, id)
    this.emit({ k: 'study', x: b.x, z: b.z })
    this.revision++
    return true
  }
  /** Calls off a waiting study, or the one under way with a place of -1, and tells how much gold comes back: all of it. */
  callOff(labId: number, place: number) {
    const b = this.byId(labId), id = place < 0 ? b?.study?.id : b?.next[place]
    if (!b || !id) return 0
    // Later ranks of the same study move up, so what comes back is the price of the last one.
    const back = researchCost(RESEARCH_BY_ID.get(id)!, (this.studies[id] ?? 0) + this.pending(id))
    if (place < 0) this.takeUp(b, b.next.shift())
    else b.next.splice(place, 1)
    this.gold += back
    this.tally.spent -= back
    this.revision++
    return back
  }
  private takeUp(b: Building, id?: string) {
    const total = id ? researchTime(RESEARCH_BY_ID.get(id)!, (this.studies[id] ?? 0) + 1) : 0
    b.study = id ? { id, left: total, total } : null
  }
  /** Gold paid for what a lab has not learnt yet. */
  owed(b: Building) {
    const ranks = new Map<string, number>()
    let gold = 0
    for (const id of b.study ? [b.study.id, ...b.next] : b.next) {
      const rank = (ranks.get(id) ?? this.studies[id] ?? 0) + 1
      ranks.set(id, rank)
      gold += researchCost(RESEARCH_BY_ID.get(id)!, rank)
    }
    return gold
  }
  /** Gets on with the study under way, and with the next one as soon as it is done. */
  private pore(b: Building, work: number) {
    while (b.study && (b.study.left -= work) <= 0) {
      const { id, left } = b.study
      this.learn(id)
      this.takeUp(b, b.next.shift())
      work = -left
    }
  }
  private learn(id: string) {
    this.tally.research++
    this.studies = { ...this.studies, [id]: (this.studies[id] ?? 0) + 1 }
    if (id === 'core-hp') { const more = CORE.hp * .2; this.core.max += more; this.core.hp = Math.min(this.core.max, this.core.hp + more) }
    if (id === 'hero-life') {
      const was = this.hero.max
      this.hero.max = HERO.hp * (1 + .4 * this.studies[id])
      if (this.hero.i >= 0) { this.crowd.hp[this.hero.i] += this.hero.max - was; this.crowd.maxHp[this.hero.i] = this.hero.max }
    }
    if (id === 'masonry') for (const w of this.walls) { const k = (1 + .22 * this.studies[id]) / (1 + .22 * (this.studies[id] - 1)); w.hp *= k; w.max *= k }
    for (const b of this.buildings) this.retune(b)
    this.emit({ k: 'learnt', x: this.map.core.x, z: this.map.core.z, kind: id })
    this.revision++
  }

  moveHero(x: number, z: number) {
    const h = this.hero
    if (h.i < 0) return false
    h.work = []
    return this.sendHero(x, z)
  }
  private sendHero(x: number, z: number, passes?: number) { return this.send(this.hero, -1, x, z, passes) }
  /** Lays the way for somebody who does not march in a block. `id` tells his ways from everybody else's. */
  private send(h: Walker, id: number, x: number, z: number, passes = 10) {
    const c = this.openCell(x, z)
    if (h.i < 0 || c < 0) return false
    const field = this.fieldTo(id, x, z, true)
    h.route = layRoute(this.map.ground, field, this.crowd.x[h.i], this.crowd.z[h.i], 1, { passes, end: this.map.ground.natural[this.map.ground.cell(x, z)] >= 1 && !this.map.ground.occ[this.map.ground.cell(x, z)] ? { x, z } : undefined })
    h.ri = 0
    h.seen = this.map.ground.version
    return true
  }

  // ---- the specialists -------------------------------------------------------------------------------------------------

  get tent() { return this.buildings.find(b => isHall(b.kind)) }
  ace(kind: AceKind) { return this.aces.find(a => a.kind === kind)! }
  /** Whether a body goes its own way, as the hero and the specialists do, instead of marching in a block. */
  solo(i: number) { return i === this.hero.i || this.crowd.home[i] < -1 }
  /** The skills of a specialist as the tent stands now. */
  aceStats(kind: AceKind) { return aceStats(kind, this.tent?.level ?? 1) }
  /** Calls one of the four to the tent. That is paid for once: whenever one falls, the tent trains a successor by itself. */
  hire(kind: AceKind) {
    const a = this.ace(kind), { cost } = ACE_PLANS[kind], { tent } = this
    if (a.hired || !tent || tent.raise > 0 || this.gold < cost || this.phase === 'won' || this.phase === 'lost') return false
    this.gold -= cost
    this.tally.spent += cost
    Object.assign(a, { hired: true, away: this.aceStats(kind).train })
    this.emit({ k: 'study', x: tent.x, z: tent.z })
    this.revision++
    return true
  }
  /** One of them steps out of the tent. */
  callAce(a: Ace) {
    const { tent } = this, stats = this.aceStats(a.kind)
    if (!tent) return
    const { x, z } = this.doorstep(tent, UNITS[a.kind].r + .4)
    Object.assign(a, { i: this.crowd.add(UNITS[a.kind], x, z, tent.turn, 0, stats.hp, stats.atk), away: 0, wait: 0, route: null, job: null, dug: 0, cool: .3, stuck: 0 })
    if (a.i < 0) { a.away = 1; return }
    this.crowd.home[a.i] = badge(a.kind)
    this.boonAtk[a.i] = this.boonHp[a.i] = this.boonBack[a.i] = this.covered[a.i] = 0
    this.emit({ k: 'aceback', x, z, kind: a.kind })
    this.revision++
  }
  /** Brings somebody in the field up to what the tent has to offer. */
  private fit(a: Ace) {
    if (a.i < 0) return
    const { crowd: c } = this, stats = this.aceStats(a.kind), more = stats.hp - c.maxHp[a.i]
    c.maxHp[a.i] = stats.hp
    c.hp[a.i] += Math.max(0, more)
    c.atk[a.i] = stats.atk
  }
  sendAce(a: Ace, x: number, z: number, passes?: number) { return this.send(a, -8000 - ACES.indexOf(a.kind), x, z, passes) }
  /** The player sends somebody he leads himself to a spot. */
  moveAce(kind: AceKind, x: number, z: number) {
    const a = this.ace(kind)
    if (a.i < 0 || !a.manual) return false
    a.job = null
    return this.sendAce(a, x, z)
  }
  /** Takes one of them by the hand, or leaves him to himself again. */
  leadAce(kind: AceKind, manual: boolean) {
    const a = this.ace(kind)
    if (a.manual === manual) return
    Object.assign(a, { manual, route: null, job: null, dug: 0, cool: 0 })
    this.revision++
  }
  /** Whether a pit can be dug at a spot. */
  pitGround(x: number, z: number) {
    const { ground, core, gates } = this.map, far = (list: Point[], d: number) => list.every(p => Math.hypot(p.x - x, p.z - z) >= d)
    return ground.inside(x, z) && ground.clearAt(x, z) > 1 && !ground.occ[ground.cell(x, z)] && ground.roomAt(x, z) > 1 && far([core], 6) && far(gates, 8) && far(this.pits, PIT.apart) && far(this.mines, 2.8) && far(this.walls, 2.4)
  }
  /** What keeps a specialist from using the skill right now, if anything does. */
  aceBar(kind: AceKind): 'none' | 'away' | 'rest' | 'busy' | null {
    const a = this.ace(kind)
    return !a.hired || this.phase !== 'playing' ? 'none' : a.i < 0 ? 'away' : a.wait > 0 ? 'rest' : a.job ? 'busy' : null
  }
  /** Lets one of them show what he can do, at a spot in the road if it is a pit. */
  useAce(kind: AceKind, x = 0, z = 0) {
    const a = this.ace(kind)
    if (this.aceBar(kind) || kind === 'sapper' && !this.pitGround(x, z)) return false
    if (kind === 'sapper') { Object.assign(a, { job: { x, z }, dug: 0 }); this.sendAce(a, x, z); this.revision++; return true }
    const { last, reach } = this.aceStats(kind)
    if (kind === 'tambour') { this.morale = last; this.lightFalls(true) }
    else if (kind === 'sergeant') this.drill = last
    else this.golden = last
    this.feat(a, last, reach)
    return true
  }
  private feat(a: Ace, last: number, reach: number) {
    const { x, z } = this.crowd
    a.wait = this.aceStats(a.kind).wait
    this.tally.feats++
    this.emit({ k: 'feat', x: x[a.i], z: z[a.i], r: reach, kind: a.kind, n: last })
    this.revision++
  }
  /** The sapper has finished: the cover is laid, and the horde does not see a thing. With one pit too many the oldest is filled in. */
  openPit(a: Ace, { x, z }: Point) {
    const { room, reach } = this.aceStats('sapper')
    if (this.pits.length >= PIT.most) { const [old] = this.pits.splice(Math.max(0, this.pits.findIndex(p => !p.open)), 1); this.emit({ k: 'pitfull', x: old.x, z: old.z, r: reach }) }
    this.pits.push({ id: this.seq++, x, z, room, whole: room, open: 0, laid: this.clock })
    this.feat(a, 0, reach)
  }
  /** Wall pieces that may still be ordered. */
  get wallRoom() { return Math.max(0, this.wallLimit - this.walls.length - this.hero.work.filter(w => w.do === 'wall').length) }
  /** Lays out a wall across the horde's road at a point, square to the way it runs, as long as there are pieces for it. */
  spanWall(x: number, z: number, room = this.wallRoom): Point[] {
    let best = this.roads[0], bi = 0, bd = Infinity
    for (const r of this.roads) { const n = nearestOn(r, x, z); if (n.distance < bd) { bd = n.distance; best = r; bi = n.index } }
    let dx = 0, dz = 1, lo = -15, hi = 15
    if (bd < 14) {
      const a = Math.max(0, bi - 2), b = Math.min(best.n - 1, bi + 2)
      dx = best.x[b] - best.x[a]; dz = best.z[b] - best.z[a]
      const l = Math.hypot(dx, dz) || 1
      dx /= l; dz /= l
      // On open ground it only has to be as wide as the horde.
      const mid = (best.x[bi] - x) * dz - (best.z[bi] - z) * dx
      if (Math.abs(mid) < BAND) { lo = mid - BAND; hi = mid + BAND }
    }
    lo = Math.max(lo, -this.openTo(x, z, -dz, dx)); hi = Math.min(hi, this.openTo(x, z, dz, -dx))
    const want = Math.max(1, Math.round((hi - lo) / 2)), n = Math.min(want, room, 12)
    const span = Math.min(hi - lo, n * 2), mid = clamp(0, lo + span / 2, hi - span / 2)
    return [{ x: x + dz * (mid - span / 2), z: z - dx * (mid - span / 2) }, { x: x + dz * (mid + span / 2), z: z - dx * (mid + span / 2) }]
  }
  /** Open ground from a point in one direction, up to 15 metres of it. */
  private openTo(x: number, z: number, sx: number, sz: number) {
    const { ground } = this.map
    let d = 0
    for (; d < 15; d += .5) {
      const px = x + sx * (d + .5), pz = z + sz * (d + .5)
      if (!ground.inside(px, pz) || ground.clearAt(px, pz) < -.1 || ground.occ[ground.cell(px, pz)]) break
    }
    return d
  }
  /** Splits a line into wall pieces and drops those that would stand in water, in a building or in another wall. */
  planWall(a: Point, b: Point, grade: number): Work[] {
    const l = Math.hypot(b.x - a.x, b.z - a.z)
    if (l < .8) return []
    const n = Math.max(1, Math.min(14, Math.round(l / 2))), c = (b.x - a.x) / l, s = (b.z - a.z) / l, step = l / n, { ground } = this.map
    const out: Work[] = []
    let room = this.wallRoom
    for (let k = 0; k < n && room > 0; k++) {
      const x = a.x + c * step * (k + .5), z = a.z + s * step * (k + .5)
      if (!ground.inside(x, z) || ground.clearAt(x, z) < -.4) continue
      if ([-.7, 0, .7].some(u => ground.occ[ground.cell(x + c * u, z + s * u)])) continue
      if (Math.hypot(x - this.map.core.x, z - this.map.core.z) < 4) continue
      if (this.walls.some(w => Math.hypot(w.x - x, w.z - z) < 1.3)) continue
      out.push({ do: 'wall', x, z, c, s, grade })
      room--
    }
    return out
  }
  /** How many of the horde's roads a wall along a line bars, and on how many of those it leaves room for some to run past its end. */
  dams(a: Point, b: Point) {
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, wall = { id: 0, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, c: (b.x - a.x) / l, s: (b.z - a.z) / l, half: l / 2, thick: .55 }
    let ways = 0, gaps = 0
    for (const r of this.roads) {
      let i = 0, bd = Infinity
      for (let k = 1; k < r.n - 1; k++) { const d = plankDistance(wall, r.x[k], r.z[k]); if (d < bd) { bd = d; i = k } }
      if (bd > BAND) continue
      const x = r.x[i], z = r.z[i], from = Math.max(0, i - 2), to = Math.min(r.n - 1, i + 2), m = Math.hypot(r.x[to] - r.x[from], r.z[to] - r.z[from]) || 1
      const dx = (r.x[to] - r.x[from]) / m, dz = (r.z[to] - r.z[from]) / m, across = [a, b].map(p => (p.x - x) * dz - (p.z - z) * dx).sort((p, q) => p - q)
      const lo = -Math.min(BAND, this.openTo(x, z, -dz, dx)), hi = Math.min(BAND, this.openTo(x, z, dz, -dx)), from2 = Math.max(lo, across[0] - .55), to2 = Math.min(hi, across[1] + .55)
      if (to2 - from2 < 1) continue
      ways++
      if (from2 - lo > 1.6 || hi - to2 > 1.6) gaps++
    }
    return { ways, gaps }
  }
  wallPrice(grade: number) { return WALL_PLANS[WALLS[grade]].cost }
  /** Orders the hero to raise a wall from one point to another. Pieces are paid for as they go up. */
  orderWall(a: Point, b: Point, grade: number) {
    return this.hero.i < 0 || !this.hasWall(WALLS[grade]) ? 0 : this.orderWork(this.planWall(a, b, grade))
  }
  /** Gives the hero a list of pieces to put up, starting with the nearer end. */
  orderWork(work: Work[]) {
    if (this.hero.i < 0) return 0
    const x = this.crowd.x[this.hero.i], z = this.crowd.z[this.hero.i]
    if (work.length > 1 && Math.hypot(work[0].x - x, work[0].z - z) > Math.hypot(work[work.length - 1].x - x, work[work.length - 1].z - z)) work.reverse()
    this.hero.work.push(...work)
    this.revision++
    return work.length
  }
  orderMine(x: number, z: number, kind: Mine) {
    const h = this.hero, planned = h.work.filter(w => w.do === 'mine').length
    if (h.i < 0 || !this.hasMine(kind) || this.mines.length + planned >= this.mineLimit) return false
    const { ground } = this.map
    if (!ground.inside(x, z) || ground.clearAt(x, z) < .3 || ground.occ[ground.cell(x, z)]) return false
    h.work.push({ do: 'mine', x, z, kind })
    this.revision++
    return true
  }
  /** Tears a wall piece down for half its price. */
  razeWall(id: number) {
    const i = this.walls.findIndex(w => w.id === id)
    if (i < 0) return
    this.gold += Math.round(this.wallPrice(this.walls[i].grade) * .5 * this.walls[i].hp / this.walls[i].max)
    this.walls.splice(i, 1)
    this.wallsDirty = true
  }

  // ---- one step of the battle ------------------------------------------------------------------------------------------

  emit(f: Fx) { if (this.fx.length < 1400) this.fx.push(f) }
  /** Metres a foe still has to run, for picking out the leaders. */
  left(i: number) {
    const { x, z } = this.crowd
    return this.crowd.layer[i] === FOE_AIR ? Math.hypot(x[i] - this.map.core.x, z[i] - this.map.core.z) : this.toCore.at(x[i], z[i])
  }

  /** Before the battle starts everything already works, but the horde's clock stands still. */
  step() {
    const live = this.phase === 'playing'
    if (!live && this.phase !== 'ready') return
    const dt = DT
    this.tick++
    if (live) { this.clock += dt; this.runWaves(dt); this.runCommands(dt) }
    if (this.wallsDirty) this.rebuildWalls()
    this.runBuildings(dt)
    this.lightFalls()
    this.guide(dt)
    this.squads.update(dt, [this.toCore, null])
    runHero(this, dt)
    runAces(this, dt)
    this.crowd.move(dt)
    this.clash(dt)
    this.wearOff(dt)
    this.siege(dt)
    rage(this, dt)
    this.arrive()
    fireTowers(this, dt)
    moveShots(this, dt)
    runPools(this, dt)
    runMines(this, dt)
    runPits(this, dt)
    runCore(this, dt)
    this.sweepUp()
    if (!this.unlimited && this.phase === 'playing' && this.wave >= this.level.waves.length && !this.queue.length && !this.crowd.count[FOE] && !this.crowd.count[FOE_AIR]) {
      this.phase = 'won'
      this.revision++
      this.emit({ k: 'won', x: this.map.core.x, z: this.map.core.z })
    }
  }

  private runWaves(dt: number) {
    const { waves } = this.level
    if (this.unlimited || this.wave < waves.length) {
      this.nextIn -= dt
      if (this.nextIn <= 0 && this.backedUp) this.nextIn = 0
      else if (this.nextIn <= 0) {
        for (const g of waveAt(this.level, this.wave)) this.queue.push({ ...g, due: this.clock + g.at, wave: this.wave })
        for (const g of this.level.raid?.(this.wave) ?? []) this.queue.push({ ...g, due: this.clock + g.at, wave: this.wave, raid: true })
        this.queue.sort((a, b) => a.due - b.due)
        this.wave++
        this.nextIn = this.unlimited || this.wave < waves.length ? this.level.gap : 0
        if (this.wave > 1) this.gold += this.level.waveGold(this.wave)
        this.emit({ k: 'wave', x: this.map.gates[0].x, z: 2, n: this.wave })
        this.revision++
      }
    }
    // The scouts see a raid coming a few seconds ahead, on the way that is guarded least.
    if (this.queue.some(g => g.raid && !g.seen && g.due - this.clock < WARNING)) {
      const entry = this.raided = this.softest(), band = this.queue.filter(g => g.raid && !g.seen && g.due - this.clock < WARNING + 4), { x, z } = this.door(entry)
      for (const g of band) { g.gate = entry; g.seen = true }
      this.tally.raids++
      this.emit({ k: 'raid', x, z, n: band.reduce((n, g) => n + g.count, 0), kind: band[0].kind, a: entry })
      this.revision++
    }
    // They come when the scouts said they would, whoever else is still waiting outside.
    if (this.queue.some((g, k) => k > 0 && g.raid && g.due <= this.clock && !this.queue[k - 1].raid)) {
      const band = this.queue.filter(g => g.raid && g.due <= this.clock)
      this.queue = [...band, ...this.queue.filter(g => !band.includes(g))]
    }
    // A block that finds its gate busy waits its turn without holding up the other gates.
    // Give a due chief first refusal at its gate even when old blocks are waiting.
    if (this.level.chief) {
      const at = this.queue.findIndex(g => g.chief && g.due <= this.clock)
      if (at > 0) this.queue.unshift(...this.queue.splice(at, 1))
    }
    const busy = new Set<string>()
    for (let k = 0; k < this.queue.length && k < 14; k++) {
      const g = this.queue[k]
      if (g.due > this.clock) break
      const air = !!UNITS[g.kind].air, key = `${this.entryOf(g)}:${air ? 1 : 0}:${air ? 0 : Math.sign(g.lane)}`, most = FIELD_CAP + (g.raid ? BAND_CAP : 0)
      if (busy.has(key)) continue
      const heads = g.count + (g.vehicle ? 1 : 0), count = this.crowd.count
      const full = this.level.chief
        ? count[FOE] + count[FOE_AIR] + heads > most - (g.chief ? 0 : 1) || count[0] + count[1] + count[2] + count[3] + heads >= CAP
        : count[FOE] + g.count > most
      if (full || !this.release(g)) { busy.add(key); continue }
      this.queue.splice(k--, 1)
    }
  }

  /** Raids on their way in: where they will break through, and in how many seconds. */
  get raids() {
    const out: { gate: number; left: number }[] = []
    for (const g of this.queue) if (g.raid && g.seen && g.due > this.clock && !out.some(o => o.gate === g.gate)) out.push({ gate: g.gate, left: g.due - this.clock })
    return out
  }
  /** Where somebody comes in: at one of the gates, or beyond those on a side path. */
  door(entry: number): Gate { const { gates, trails } = this.map; return gates[entry] ?? trails[entry - gates.length] ?? gates[0] }
  /** The way from there to the core. */
  way(entry: number): Route { return this.roads[entry] ?? this.sides[entry - this.roads.length] ?? this.roads[0] }
  private entryOf(g: Waiting) { return g.raid ? g.gate : g.gate % this.map.gates.length }
  /** The way in that the fewest towers and troops look after. Raiders do not queue up behind the crowd at a gate, and they would rather not come the same way twice in a row. */
  private softest() {
    let best = 0, least = Infinity
    ;[...this.roads, ...this.sides].forEach((r, k) => {
      let guard = this.rng.next() * 6 + (k === this.raided ? 8 : 0)
      if (this.queue.some(g => !g.raid && g.due <= this.clock && this.entryOf(g) === k)) guard += 1e3
      for (const b of this.buildings) if (b.raise <= 0) {
        if (b.tower?.ground) for (let i = 8; i < r.n; i += 3) if (Math.hypot(r.x[i] - b.x, r.z[i] - b.z) < b.tower.range) guard += b.level
        if (b.post && this.stationed(b) && nearestOn(r, b.post.x, b.post.z).distance < 9) guard += 6
      }
      if (guard < least) { least = guard; best = k }
    })
    return best
  }
  strength(wave: number, kind?: FoeKind) { return this.level.power(wave) * (kind === 'titan' || kind === 'overlord' ? this.level.boss ?? 1 : 1) }
  /** Forms a block up beyond its gate. False when the last one is still in the way. */
  private release(g: Waiting) {
    const def = UNITS[g.kind], entry = this.entryOf(g), gate = this.door(entry), air = !!def.air
    const files = Math.min(g.files, g.count), rows = Math.ceil(g.count / files), hw = files / 2 * def.gapF
    let back = air ? 6 : 2.5
    for (const o of this.squads.list) {
      if (o.side || o.air !== air || o.entry !== entry) continue
      const tail = o.back + o.len - o.ri
      if (tail < -1 || (!air && Math.abs(o.lane - g.lane) > o.hw + hw)) continue
      back = Math.max(back, tail + 2.2)
    }
    const depth = rows * def.gapR + (g.vehicle ? 4 : 0)
    if (back + depth > 28 && back > 9) return false
    const x = gate.x - gate.dx * back, z = gate.z - gate.dz * back, { core } = this.map
    const route = air
      ? straightRoute(x + gate.dz * g.lane, z - gate.dx * g.lane, core.x, core.z)
      : layRoute(this.map.ground, this.toCore, x, z, 0, { end: core })
    // In the free mode the narrower gates are never empty again after a while. Whoever had to wait there comes in as strong as the wave that is running by then.
    const k = this.strength(this.level.endless && !this.unlimited ? this.wave - 1 : g.wave, g.kind) * (g.chief?.power ?? 1)
    const q = this.squads.make(def, route.x[0], route.z[0], gate.dx, gate.dz, route, files, { lane: air ? 0 : g.lane, off: air ? 0 : g.lane, full: files, entry, wave: g.wave, back, rem: 1e5, raider: !!g.raid })
    if (g.chief) q.chief = g.chief
    if (g.vehicle) {
      const v = UNITS[g.vehicle], i = this.crowd.add(v, x, z, Math.atan2(gate.dx, gate.dz), q.id, v.hp * k * Math.min(k, ENGINE_CAP))
      q.vehicle = i
      if (i >= 0) { this.crowd.atk[i] *= k; this.doom[i] = 0; this.crowd.rest[i] = this.rng.range(1, 3) }
      if (g.vehicle === 'ram') q.split = v.r + .15
      else q.lead = v.r * 2 + 2.6
      q.speed = Math.min(def.speed, v.speed)
      q.cover = { kind: 'vehicle', hp: 1, max: 1, hit: 9 }
    }
    let hp = 0
    for (let i = 0; i < g.count; i++) {
      const j = this.crowd.add(def, x, z, 0, q.id, def.hp * k, def.atk * k)
      if (j < 0) break
      this.doom[j] = 0
      if (def.wild) this.crowd.rest[j] = this.rng.range(.4, 3)
      this.squads.join(q, j)
      hp += def.hp * k
    }
    this.squads.measure(q)
    if (g.cover) q.cover = { kind: g.cover, hp: hp * (g.cover === 'shields' ? .95 : 1.05), max: hp * (g.cover === 'shields' ? .95 : 1.05), hit: 9 }
    this.squads.settle(q)
    return true
  }

  // ---- ways ------------------------------------------------------------------------------------------------------------

  private refreshWays() {
    const { ground, core, gates, trails } = this.map
    this.toCore.run(ground.cost(0), coreCells(ground, core))
    const from = (g: Gate) => layRoute(ground, this.toCore, g.x - g.dx * 2, g.z - g.dz * 2, 0, { end: core })
    this.roads = gates.map(from)
    this.sides = trails.map(from)
    if (this.spare.w !== this.map.w) this.spare = new FlowField(this.map.w, this.map.h)
    this.seen = ground.version
    this.lanes.length = Math.min(this.lanes.length, 6)
    for (const l of this.lanes) l.t = -9
  }
  private rebuildWalls() {
    this.wallsDirty = false
    this.map.ground.setPlanks(this.walls.map(w => ({ id: w.id, x: w.x, z: w.z, c: w.c, s: w.s, half: 1, thick: .55 })))
    this.revision++
  }
  /** The nearest cell defenders can stand on. */
  private openCell(x: number, z: number) {
    const { ground, w, h } = this.map, cost = ground.cost(1)
    const cx = clamp(Math.floor(x), 0, w - 1), cz = clamp(Math.floor(z), 0, h - 1)
    for (let r = 0; r < 9; r++) {
      let best = -1, bd = 1e9
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue
        const nx = cx + dx, nz = cz + dz
        if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue
        const c = nz * w + nx
        if (cost[c] >= BLOCKED || ground.occ[c]) continue
        const d = (nx + .5 - x) ** 2 + (nz + .5 - z) ** 2
        if (d < bd) { bd = d; best = c }
      }
      if (best >= 0) return best
    }
    return -1
  }
  /** Ways for the defenders to one spot, shared by every block that is going there. Whoever hunts somebody down makes do with one that is a moment old, but the way home has to lead exactly there: the place may just have been moved. */
  private fieldTo(id: number, x: number, z: number, fresh = false) {
    const { version } = this.map.ground, home = id < 0 && id > -9000
    let l = this.lanes.find(k => k.id === id)
    if (l && !fresh && this.clock - l.t < .8 && (!home || l.x === x && l.z === z && l.version === version)) return l.field
    if (!l) {
      if (this.lanes.length < 7) { l = { id, t: 0, x, z, version, field: new FlowField(this.map.w, this.map.h) }; this.lanes.push(l) }
      else l = this.lanes.reduce((a, b) => (b.t < a.t ? b : a))
    }
    Object.assign(l, { id, t: this.clock, x, z, version })
    const c = this.openCell(x, z)
    l.field.run(this.map.ground.cost(1), c < 0 ? [] : [c])
    return l.field
  }

  // ---- orders ----------------------------------------------------------------------------------------------------------

  /** Which side of a building its people leave by: the open one that looks up the road. */
  doorSide(b: { x: number; z: number; half: number }) {
    const { ground } = this.map
    const up = this.upRoad(b.x, b.z)
    let best = 0, bs = -1e9
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const x = b.x + dx * (b.half + 1.6), z = b.z + dz * (b.half + 1.6)
      const room = ground.inside(x, z) ? Math.min(3, ground.roomAt(x, z)) : -5
      const s = room * 1.4 + (dx * up.dx + dz * up.dz) * 1.6
      if (s > bs) { bs = s; best = Math.atan2(dx, dz) }
    }
    return best
  }
  /** Moves a camp's door to another side once something has been built against it. */
  private clearDoor(b: Building) {
    const { ground } = this.map, d = b.half + 1.1
    if (ground.occ[ground.cell(b.x + Math.sin(b.turn) * d, b.z + Math.cos(b.turn) * d)] === 0) return
    const turn = this.doorSide(b)
    if (turn === b.turn) return
    b.turn = turn
    b.post = null
  }
  /** The ground in front of a door, or beyond whatever stands against it. */
  private doorstep(b: Building, gap: number): Point {
    const { ground } = this.map, dx = Math.sin(b.turn), dz = Math.cos(b.turn)
    for (let d = b.half + gap; d < b.half + 13; d += .5) {
      const x = b.x + dx * d, z = b.z + dz * d
      if (ground.inside(x, z) && !ground.occ[ground.cell(x, z)]) return { x, z }
    }
    return { x: b.x + dx * (b.half + gap), z: b.z + dz * (b.half + gap) }
  }
  /** The direction to face to see the horde coming, and how far the road is. */
  private upRoad(x: number, z: number) {
    let best = this.roads[0], bi = 0, bd = Infinity
    for (const r of this.roads) { const n = nearestOn(r, x, z); if (n.distance < bd) { bd = n.distance; best = r; bi = n.index } }
    const i = Math.max(0, bi - 16)
    const dx = best.x[i] - x, dz = best.z[i] - z, l = Math.hypot(dx, dz) || 1
    return { dx: dx / l, dz: dz / l, far: bd }
  }
  /** Whether a block standing there would be on open ground, clear of doors and of every other parade. */
  private stands(b: Building, p: Post) {
    const def = UNITS[b.camp!.unit], { ground, core, w, h } = this.map
    const hw = (p.files - 1) / 2 * def.gapF + def.r + .3, len = (p.rows - 1) * def.gapR + def.r + .3, reach = hw + len
    const across = Math.max(2, Math.ceil(hw * 2 / .9)), along = Math.max(2, Math.ceil((len + def.r) / .9))
    /** Asks the same of points all over the block. */
    const everywhere = (ok: (x: number, z: number) => boolean) => {
      for (let i = 0; i <= across; i++) for (let j = 0; j <= along; j++) {
        const lat = (i / across * 2 - 1) * hw, back = j / along * (len + def.r) - def.r
        if (!ok(p.x - p.dx * back + p.dz * lat, p.z - p.dz * back - p.dx * lat)) return false
      }
      return true
    }
    // Between houses most places fail on the ground itself, so that is asked first and the neighbours only afterwards.
    if (!everywhere((x, z) => x >= 1 && x <= w - 1 && z >= 8 && z <= h - 1.5 && (!!def.air || ground.clearAt(x, z) >= .25 && !ground.occ[ground.cell(x, z)] && Math.hypot(x - core.x, z - core.z) >= 5))) return false
    const close = (q: Point, far: number) => Math.abs(q.x - p.x) < far && Math.abs(q.z - p.z) < far
    const within = (x: number, z: number, q: Post, qw: number, ql: number) => { const rx = x - q.x, rz = z - q.z, back = -(rx * q.dx + rz * q.dz); return back > -.6 && back < ql && Math.abs(rx * q.dz - rz * q.dx) < qw }
    if (!def.air) for (const o of this.buildings) if (o.camp && close(o, reach + o.half + 5.5)) for (const d of [1, 3]) if (within(o.x + Math.sin(o.turn) * (o.half + d), o.z + Math.cos(o.turn) * (o.half + d), p, hw + 1.2, len + 1)) return false
    const others: { p: Post; hw: number; len: number }[] = []
    for (const o of this.buildings) if (o.post && o.camp && o !== b && close(o.post, reach + 12) && !!UNITS[o.camp.unit].air === !!def.air && Math.hypot(o.post.x - p.x, o.post.z - p.z) < reach + 12) {
      const d = UNITS[o.camp.unit]
      others.push({ p: o.post, hw: (o.post.files - 1) / 2 * d.gapF + d.r + .3, len: (o.post.rows - 1) * d.gapR + d.r + .3 })
    }
    return !others.length || everywhere((x, z) => !others.some(o => within(x, z, o.p, o.hw, o.len)))
  }
  /** Looks for open ground near a camp where its troops can stand in ranks, for fewer of them if there is little room. */
  private findPost(b: Building): Post | null {
    const s = b.camp!, def = UNITS[s.unit], { ground } = this.map, cap = Math.round(s.cap), full = parade(def)
    const fx = Math.sin(b.turn), fz = Math.cos(b.turn)
    // The lie of the land is the same for a parade of any size.
    const spots: { x: number; z: number; r: number; lean: number; up: { dx: number; dz: number; far: number }; v: number }[] = []
    for (let r = def.air ? 0 : b.half + 2.5; r < b.half + 13; r += 1.3) for (let a = 0; a < (r ? 20 : 1); a++) {
      const t = a / 20 * Math.PI * 2, x = b.x + Math.sin(t) * r, z = b.z + Math.cos(t) * r
      if (ground.inside(x, z)) spots.push({ x, z, r, lean: Math.sin(t) * fx + Math.cos(t) * fz, up: this.upRoad(x, z), v: 0 })
    }
    for (const k of [1, .8, .6, .4]) {
      const files = Math.max(2, Math.round(full[0] * k)), rows = Math.max(1, Math.min(Math.round(full[1] * (k > .7 ? 1 : .8)), Math.ceil(cap / files)))
      const depth = (rows - 1) * def.gapR, wide = files / 2 * def.gapF
      for (const o of spots) o.v = -o.r * .55 + o.lean * (def.air ? .3 : 2.4) + (def.air ? 0 : Math.min(0, o.up.far - wide - 3) * .9)
      // From the best spot down, so that the first one with room is the answer.
      for (const { x, z, up } of [...spots].sort((a, b) => b.v - a.v)) {
        const p = { x: x + up.dx * depth / 2, z: z + up.dz * depth / 2, dx: up.dx, dz: up.dz, files, rows }
        if (!this.stands(b, p)) continue
        if (def.air) return p
        // Straight from the door to the parade, with nothing in between.
        const ox = b.x + fx * (b.half + 1.2), oz = b.z + fz * (b.half + 1.2)
        let open = true
        for (let i = 1; i < 8 && open; i++) { const px = ox + (x - ox) * i / 8, pz = oz + (z - oz) * i / 8; if (ground.clearAt(px, pz) < .3 || ground.occ[ground.cell(px, pz)]) open = false }
        if (open) return p
      }
    }
    return null
  }
  /** Where troops draw up who do not charge: near the flag if there is one, otherwise where the towers are of most help to them. Those who hold stand on the road behind a tower, those who flank on both sides of it, and an ambush where rock and trees hide it. */
  private station(b: Building, now: Post | null): Post | null {
    const s = b.camp!, def = UNITS[s.unit], { ground, w, h } = this.map, how = this.stanceOf(b), lurk = how === 'ambush', aside = how !== 'hold', cap = Math.round(s.cap), full = parade(def), half = (Math.min(full[1], Math.ceil(cap / full[0])) - 1) * def.gapR / 2
    const mates = this.buildings.filter(o => o !== b && o.camp && o.post && this.stanceOf(o) === how).map(o => o.post!)
    const towers = this.buildings.filter(o => o.tower?.ground), { flag } = b, flames = new Map<Route, number[]>(), paired = new Map<Route, Beside[]>(), lined = new Map<Route, number[]>()
    /** How much fire falls on a spot on the road, and whether anybody can fight there right under a tower. Of the towers somebody holds only those count that he stands behind. */
    const fire = (r: Route, i: number) => {
      let row = flames.get(r)
      if (!row) flames.set(r, row = [])
      if (row[i] !== undefined) return row[i]
      let v = 0
      towers.forEach((o, n) => { const d = Math.hypot(o.x - r.x[i], o.z - r.z[i]), k = 1 + .35 * (o.level - 1); if (aside || abreast(r)[n] <= i) v += d < COVER ? k : d < o.tower!.range * .85 ? k * .3 : 0 })
      return row[i] = v
    }
    /** At which metre of a road each tower stands. */
    const abreast = (r: Route) => { let all = lined.get(r); if (!all) lined.set(r, all = towers.map(o => { const t = beside(r, o.x, o.z); return t.far < HOLD.aside ? t.at : Infinity })); return all }
    const others = (r: Route) => { let all = paired.get(r); if (!all) paired.set(r, all = mates.map(o => beside(r, o.x, o.z))); return all }
    /** What a place is worth. The fight will be between the tower and those who hold behind it, and down the road from an ambush. */
    const value = ({ x, z, road: r, at, far, left }: Verge) => {
      const walk = Math.hypot(x - b.x, z - b.z) * .06
      if (!aside) {
        const front = at - half, all = abreast(r), gap = front - this.lastOf(all, front - 2)
        // They would rather have all of the towers nearby before them than stand in the midst of them, a tower near their own door than one far away, and one that nobody else holds yet.
        let less = walk * 2 + Math.max(0, far - 3) * .3 + Math.abs(gap - HOLD.behind) * .2
        towers.forEach((o, n) => { if (all[n] > front - 2 && all[n] < front + 8) less += .3 * (1 + .35 * (o.level - 1)) })
        for (const o of others(r)) if (Math.abs(o.at - front) < 12 && o.far < 6) less += .8
        return gap > HOLD.room ? -99 : fire(r, clamp(Math.round(front - 2), 0, r.n - 1)) - less
      }
      const v = fire(r, clamp(at + (lurk ? 5 : 0), 0, r.n - 1))
      if (!lurk) {
        // One wing on this side and another on that one, level with each other.
        let pair = 0
        for (const o of others(r)) if (Math.abs(o.at - at) < 9 && o.far < 14) pair += o.left === left ? -1 : 1.2
        return v ? v + clamp(pair, -2, 1.2) - walk - Math.abs(far - 8) * .15 : -99
      }
      return v * .5 - walk + 1.2 - Math.abs(ground.clearAt(x, z) - 1.6) * .35 - Math.abs(far - 8) * .15 + Math.min(2, at / r.n * 3)
    }
    const spots: { x: number; z: number; v: number }[] = []
    const note = (x: number, z: number, v: number) => { if (x > 1 && z > 8 && x < w - 1 && z < h - 1.5 && ground.clearAt(x, z) > .25 && !ground.occ[ground.cell(x, z)]) spots.push({ x, z, v }) }
    // Whoever is to wait beside the road takes a flag that stands on it for the stretch of road that is meant.
    if (flag) for (let r = 0; r < (aside ? 13 : 9); r += 1.2) for (let a = 0; a < (r ? 14 : 1); a++) { const x = flag.x + Math.sin(a / 7 * Math.PI) * r, z = flag.z + Math.cos(a / 7 * Math.PI) * r; note(x, z, -r - (aside && this.byRoad(x, z).far < VERGE ? 20 : 0)) }
    else for (const p of this.verges(aside)) note(p.x, p.z, value(p))
    spots.sort((p, q) => q.v - p.v)
    const settle = (p: Post | null, at: Point | null = p) => { if (p && at && !aside) p.pass = this.gatepost(at, flag ? 1 : -1.5); return p }
    if (!flag && (!spots.length || spots[0].v < -90)) return settle(this.findPost(b))
    // Nobody strikes camp for a place that is only a little better.
    if (now && !flag && spots[0].v < Math.max(...(aside ? [this.byRoad(now.x, now.z)] : this.roadsAt(now.x - now.dx * half, now.z - now.dz * half)).map(value)) + 1.5) return settle(now)
    // They would rather draw up in a smaller block than stand in the middle of the road.
    for (const least of flag && aside ? [-15, -99] : [-99]) for (const k of [1, .8, .6, .4]) {
      const files = Math.max(2, Math.round(full[0] * k)), rows = Math.max(1, Math.min(Math.round(full[1] * (k > .7 ? 1 : .8)), Math.ceil(cap / files))), depth = (rows - 1) * def.gapR
      for (const { x, z, v } of spots) {
        if (v < least || !flag && v < spots[0].v - 4) break
        // A flag is where the front of those who hold it stands.
        const up = aside ? this.toRoad(x, z) : this.upRoad(x, z), lead = flag && !aside ? 0 : depth / 2, p = { x: x + up.dx * lead, z: z + up.dz * lead, dx: up.dx, dz: up.dz, files, rows }
        if (this.stands(b, p) && this.toCore.at(p.x, p.z) < 1e6) return settle(p)
      }
    }
    // No room behind the tower: they wait at their own door for whoever comes past it.
    return settle(this.findPost(b), flag ?? { x: spots[0].x, z: spots[0].z })
  }
  /** The last of the towers beside a road that somebody has behind him who has got this far. */
  private lastOf(towers: number[], at: number) { let last = -Infinity; for (const t of towers) if (t <= at && t > last) last = t; return last }
  /** The spot on the road beside the tower that whoever holds a place has before him, if there is one that near. */
  private gatepost(p: Point, slack: number): Point | undefined {
    const towers = this.buildings.filter(o => o.tower?.ground)
    let near = HOLD.room + 6, pass: Point | undefined
    for (const { road: r, at } of this.roadsAt(p.x, p.z)) {
      const i = this.lastOf(towers.map(o => beside(r, o.x, o.z)).filter(t => t.far < HOLD.aside).map(t => t.at), at + slack)
      if (at - i <= near) { near = at - i; pass = { x: r.x[i], z: r.z[i] } }
    }
    return pass
  }
  /** Every road that runs through a spot. Where two of them join, a tower may stand beside only one of them. */
  private roadsAt(x: number, z: number): Verge[] {
    const all = this.roads.map(road => ({ x, z, road, ...beside(road, x, z) })), least = Math.min(...all.map(p => p.far))
    return all.filter(p => p.far < least + 2)
  }
  /** The road of the horde that passes nearest to a spot, and how the spot lies to it. */
  private byRoad(x: number, z: number): Verge {
    let road = this.roads[0], best = beside(road, x, z)
    for (const r of this.roads.slice(1)) { const p = beside(r, x, z); if (p.far < best.far) { road = r; best = p } }
    return { x, z, road, ...best }
  }
  /** Every other metre of the roads, or the ground on both sides of it that no other road comes near. */
  private verges(aside: boolean) {
    let all = VERGES.get(this.roads)
    if (!all) VERGES.set(this.roads, all = [])
    return all[+aside] ??= this.roads.flatMap(r => {
      const out: Verge[] = []
      for (let i = 12; i < r.n - 10; i += 2) {
        if (!aside) { out.push(this.byRoad(r.x[i], r.z[i])); continue }
        const dx = r.x[i + 1] - r.x[i - 1], dz = r.z[i + 1] - r.z[i - 1], l = Math.hypot(dx, dz) || 1
        for (const off of [-10.5, -9, -7.5, 7.5, 9, 10.5]) { const p = this.byRoad(r.x[i] + dz / l * off, r.z[i] - dx / l * off); if (p.far > VERGE) out.push(p) }
      }
      return out
    })
  }
  /** The way from a hiding place to the road, a few steps further down. */
  private toRoad(x: number, z: number) {
    const { road, at } = this.byRoad(x, z), i = Math.min(road.n - 1, at + 3), dx = road.x[i] - x, dz = road.z[i] - z, l = Math.hypot(dx, dz) || 1
    return { dx: dx / l, dz: dz / l }
  }
  /** How far a block still has to go when it passes this place on the road. */
  private abreast(p: Point) { const { road, at } = this.byRoad(p.x, p.z); return this.toCore.at(road.x[at], road.z[at]) }
  /** Works out which blocks the troops of each camp with a place of its own may go for right now. */
  private watch(prey: Squad[]) {
    const { games, ripe } = this, hunted = new Set<number>()
    games.clear()
    ripe.clear()
    if (!prey.length) return
    for (const q of this.squads.list) if (q.side && q.target && q.mode === 'charge') hunted.add(q.home * 1e6 + q.target)
    /** How near each block has come to a tower that can hurt it. */
    const heat = prey.map(o => {
      let d = Infinity
      for (const b of this.buildings) if (b.tower?.ground && b.raise <= 0 && Math.abs(b.x - o.x) < 30 && Math.abs(b.z - o.z) < 30) for (let e = 0; e < o.len + 3; e += 3) { const at = this.squads.place(o, Math.min(e, o.len), 0); d = Math.min(d, Math.hypot(at.x - b.x, at.z - b.z)) }
      return d
    })
    for (const b of this.buildings) {
      if (!b.camp || !this.stationed(b)) continue
      const p = b.post ?? b, how = this.stanceOf(b), lurk = how === 'ambush', sweep = how === 'flank', reach = sweep ? SWEEP : HOLD, lair = lurk ? this.abreast(p) : 0, list: Squad[] = []
      // The tower those who hold have before them: where the road passes it, and how far that is from where they stand.
      const pass = how === 'hold' ? b.post?.pass : undefined, line = this.lineOf(b), way = pass && this.byRoad(pass.x, pass.z).road, gap = pass ? Math.hypot(p.x - pass.x, p.z - pass.z) : 0
      for (const [k, o] of prey.entries()) {
        if (Math.abs(o.x - p.x) > 50 || Math.abs(o.z - p.z) > 50) continue
        const on = hunted.has(b.id * 1e6 + o.id)
        let d = Infinity, x = 0, z = 0
        for (let e = 0; ; e += 2.5) { const at = this.squads.place(o, Math.min(e, o.len), 0), l = Math.hypot(at.x - p.x, at.z - p.z); if (l < d) { d = l; x = at.x; z = at.z } if (e >= o.len) break }
        if (lurk) {
          // Enough of the block has gone by, or its front has and is held up there by others or by a wall. An ambush that is found out fights as well, but surprises nobody.
          const past = lair - o.rem, halted = o.v < .3 || this.clock - o.fray < 1.5, falls = d < LAIR.reach && past > Math.max(2.5, halted ? 0 : o.len * LAIR.pass) && past < o.len + LAIR.reach
          if (falls) ripe.set(b.id, [...ripe.get(b.id) ?? [], o])
          if (falls || d < 3 || on && past > 0 && d < LAIR.reach + 10) list.push(o)
        } else if (way) {
          // Nobody is game before he has come past the tower, unless he runs right into them. Whoever has is theirs, and they do not go after him the other way.
          const past = line - o.rem
          if (d < 3 || past > (on ? -HOLD.give : .3) && d < gap + (on ? HOLD.chase : HOLD.fall) && (d < 5 || this.sees(p, x, z) || nearestOn(way, x, z).distance < 5)) list.push(o)
        } else if (sweep && heat[k] < (on ? COVER + 5 : COVER + 1) || d < (on ? reach.far : reach.near) && (d < 5 || this.sees(p, x, z)) || sweep && d < SWEEP.help && this.clock - o.fray < 1.5) list.push(o)
      }
      if (list.length) games.set(b.id, list)
    }
  }
  /** How far a block still has to go when it passes the tower that a camp holds, or nothing if there is no such tower. */
  private lineOf(b: Building | undefined) { const pass = b && this.stanceOf(b) === 'hold' ? b.post?.pass : undefined; return pass ? this.toCore.at(pass.x, pass.z) : Infinity }
  /** Whether nothing but open ground lies between two spots. */
  private sees(p: Point, x: number, z: number) {
    for (let k = 1; k < 6; k++) if (this.map.ground.clearAt(p.x + (x - p.x) * k / 6, p.z + (z - p.z) * k / 6) < 0) return false
    return true
  }
  /** Blocks to be found in the field right now, on the ground and in the air, and how many of ours are still on their way home. */
  private prey: Squad[] = []
  private wings: Squad[] = []
  private returning = 0

  private runBuildings(dt: number) {
    const { ground } = this.map, alive = this.crowd.count[ALLY] + this.crowd.count[ALLY_AIR]
    let searches = SEARCHES
    const { rations } = this
    for (const b of this.buildings) {
      b.fired += dt
      b.hurt += dt
      if (b.hurt > CALM && b.hp < b.max) b.hp = Math.min(b.max, b.hp + b.max * PATCH * dt)
      if (b.raise > 0) { b.raise -= dt; if (b.raise <= 0) { this.emit({ k: 'ready', x: b.x, z: b.z, kind: b.kind }); this.revision++ } continue }
      if (b.study) this.pore(b, dt * studyPace(b.level))
      const s = b.camp
      if (!s) continue
      const air = !!UNITS[s.unit].air, placed = this.stationed(b), busy = placed ? !!this.games.get(b.id)?.length : (air ? this.wings : this.prey).length > 0
      let guard = b.guard ? this.squads.byId.get(b.guard) : undefined
      if (!guard) b.guard = 0
      if (b.looked !== ground.version && !b.out) { b.looked = ground.version; if (!air) this.clearDoor(b) }
      if (b.posted !== ground.version && !busy && searches > 0) {
        // The ground has changed: a parade that is now in the way of something moves.
        b.posted = ground.version
        const stays = !!b.post && this.stands(b, b.post)
        if (!stays || placed && !b.flag) {
          searches -= placed ? STATION : 1
          const post = placed ? this.station(b, stays ? b.post : null) : this.findPost(b)
          if (!stays || post !== b.post) {
            b.post = post
            // Those who are still on their way to the old place turn round as well.
            for (const q of [...this.squads.list]) if (q.side && q.home === b.id && q.mode === 'march' && !q.enter) this.goHome(q, !!b.post)
            if (guard) { b.guard = 0; this.goHome(guard, !!b.post); guard = undefined }
          }
        }
      }
      // Soldiers keep coming until as many are waiting as the camp can feed; in battle until the door is choked.
      const batch = Math.round(s.batch), idle = this.resting(b), room = busy ? b.stock + batch <= s.cap : idle + batch <= s.cap + .5
      if (b.ready < 1) b.ready = Math.min(1, b.ready + dt / s.interval * rations * (this.drill > 0 ? DRILL : 1))
      if (b.ready >= 1 && room) { b.ready = 0; b.stock += batch; this.tally.trained += batch }
      if (!b.out && b.stock > 0 && alive < TROOP_CAP) {
        const most = b.post ? b.post.files * b.post.rows : 0, free = most - idle + b.stock
        const big = UNITS[s.unit].big
        if (busy) b.out = Math.min(b.stock, big ? 4 : air ? 16 : this.stanceOf(b) === 'flank' ? 22 : 45)
        else if (free > 0 && (placed || !this.returning)) b.out = Math.min(b.stock, free)
        if (b.out) { b.stock -= b.out; b.outTo = 0 }
      }
      if (b.out > 0) this.fallOut(b, s, air, busy)
    }
  }
  /** How many of a camp's people are at rest: inside, coming out, on parade or on their way there. */
  private resting(b: Building) {
    let n = b.stock + b.out
    for (const q of this.squads.list) if (q.side && q.home === b.id && (q.id === b.guard || q.mode === 'march' && !q.enter)) n += q.count
    return n
  }
  /** Lets the next rank out of the door as soon as the one before has made room, so a column is in order from its first step. */
  private fallOut(b: Building, s: CampStats, air: boolean, busy: boolean) {
    const def = UNITS[s.unit], dx = Math.sin(b.turn), dz = Math.cos(b.turn), { x, z } = air ? { x: b.x + dx * .4, z: b.z + dz * .4 } : this.doorstep(b, def.r + .15)
    let q = b.outTo ? this.squads.byId.get(b.outTo) : undefined
    if (!q) {
      // Somebody in front of the door: wait inside.
      if (this.crowd.around(air ? ALLY_AIR : ALLY, x, z, air ? 1.2 : def.r + 1.1)) return
      const files = Math.min(def.big ? 2 : air ? 4 : def.r > .5 ? 3 : busy && this.stanceOf(b) === 'flank' ? 4 : 5, b.out)
      // Those who are to swing round go left and right in turn.
      const wing = busy && !air && this.stanceOf(b) === 'flank' ? b.wing = -(b.wing || 1) : 0
      q = this.squads.make(def, x, z, dx, dz, straightRoute(x, z, x + dx * 6, z + dz * 6), files, { home: b.id, mode: busy ? 'charge' : 'march', speed: s.speed, rem: 1e5, tie: this.tie(b, wing), wing })
      b.outTo = q.id
      if (!busy) this.goHome(q, true)
    } else if (Math.hypot(q.x - x, q.z - z) < q.len + def.gapR * .96) return
    const n = Math.min(q.files, b.out)
    for (let k = 0; k < n; k++) {
      const side = (k - (n - 1) / 2) * def.gapF
      const i = this.crowd.add(def, x + dz * side, z - dx * side, b.turn, q.id, s.hp * (1 + s.guard), s.atk, s.speed)
      if (i < 0) { b.stock += b.out; b.out = 0; break }
      this.boonAtk[i] = this.boonHp[i] = this.boonBack[i] = this.covered[i] = 0
      this.crowd.home[i] = b.id
      this.crowd.mark[i] = s.charge > 0 ? 1 : 0
      this.crowd.vx[i] = dx * q.v
      this.crowd.vz[i] = dz * q.v
      this.squads.join(q, i)
      b.out--
    }
    // Once the last rank is out the block spreads to its full front.
    if (b.out <= 0) { b.out = 0; b.outTo = 0; q.full = q.wing ? q.files : Math.max(q.files, def.big ? 2 : Math.min(12, Math.round(Math.sqrt(q.count * 2)))) }
  }
  campOf(i: number) { return this.camps.get(this.crowd.home[i]) }

  private entered(q: Squad) { return q.ri - q.back > 7 }
  /** Sends every block of defenders at the foremost enemies it can meet, and home again when the field is clear. */
  private guide(dt: number) {
    const { list } = this.squads
    if (this.siegeT > 0) this.siegeT -= dt
    let relay = 3
    const prey: Squad[] = this.prey = [], wings: Squad[] = this.wings = []
    this.returning = 0
    this.closest = Infinity
    for (const q of list) {
      if (q.side) {
        if (q.levy) q.levy = Math.max(.001, q.levy - dt)
        q.rem = q.mode === 'muster' ? 1e6 : Math.max(0, q.route.n - 1 - q.ri - q.over)
        if (q.enter && q.mode === 'march') this.returning++
        continue
      }
      if (!q.count) continue
      const goal = this.map.core
      q.rem = q.air ? Math.hypot(q.x - goal.x, q.z - goal.z) : this.toCore.at(q.x, q.z)
      if (q.rem < this.closest && this.entered(q)) this.closest = q.rem
      if (q.air) wings.push(q)
      else {
        if (this.entered(q)) prey.push(q)
        // When something was built or broken, the blocks look for a new way, a few each step and the foremost first.
        if (q.version !== this.seen && relay > 0 && q.ri > q.back - 1) { this.squads.setRoute(q, layRoute(this.map.ground, this.toCore, q.x, q.z, 0, { end: goal })); q.back = 0; relay-- }
        const breach = def(q).breaker && this.siegeT > 0 ? this.breach(q) : null
        q.barge = breach !== null
        if (breach !== null) q.lane = breach
        const stands = q.v < .12 && q.leaning < 2 && !this.queues(q)
        q.stuck = stands && this.siegeT <= 0 ? q.stuck + dt : Math.max(0, q.stuck - dt * 2)
        if (q.stuck > 5 && q.lane) q.lane = 0
      }
      if (!q.rush && (q.rem < (q.air ? 9 : 7.5) && (q.air || this.squads.toWall(q) > 9) || q.stuck > 12)) { q.rush = true; q.goalX = goal.x; q.goalZ = goal.z }
      else if (q.rush && q.stuck > 5 && !q.air && this.strayed(q)) {
        // The front got there without them: the block starts again from where its people are.
        this.squads.rally(q, q.dx, q.dz)
        this.squads.setRoute(q, layRoute(this.map.ground, this.toCore, q.x, q.z, 0, { end: goal }))
        q.back = q.stuck = 0
      }
      else if (q.rush && q.stuck <= 0 && q.rem > 16) q.rush = false
      if (q.air && (this.tick + q.id) % 30 === 0) { const to = q.def.kind === 'airship' ? prowl(this, q) : goal; q.route = straightRoute(q.x, q.z, to.x, to.z); q.ri = 0 }
    }
    if (this.tick % 4 === 0) { this.watch(prey); this.command(dt * 4, prey, wings) }
    if (this.tick % 3 === 0) this.takeAim(prey.length > 0 || wings.length > 0)
  }
  /** Whether the people of a block are nowhere near its front. */
  private strayed(q: Squad) { const p = this.squads.centre(q); return Math.hypot(p.x - q.x, p.z - q.z) > q.len + 5 }
  /** Does a block only wait its turn? A long column moves in fits and starts, so it does as long as whoever is first in the line ahead of it goes on. */
  private queues(q: Squad) {
    let o: Squad | undefined = q
    for (let n = 0; o?.held && n < 40; n++) { o = this.squads.byId.get(o.held); if (o === q) return false }
    return !!o && o !== q && o.v >= .12
  }
  /** Where across its road a block of heavies finds the nearest piece of wall that the others are tearing at, or null if there is none ahead. */
  private breach(q: Squad) {
    let lane: number | null = null, bd = 34
    for (const w of this.walls) {
      if (w.hurt > 1.2 || Math.hypot(w.x - q.x, w.z - q.z) > bd) continue
      const s = this.squads.seenFrom(q, w.x, w.z)
      if (s && s.ahead > 0 && Math.abs(s.lat) < BAND + 1) { bd = Math.hypot(w.x - q.x, w.z - q.z); lane = s.lat }
    }
    return lane
  }
  private worthOf(q: Squad) { return q.count * worth(q.def) * (q.side ? 1 : 1.15) + (q.cover && q.cover.kind !== 'vehicle' ? q.cover.hp / 10 : 0) + (q.vehicle >= 0 ? this.crowd.hp[q.vehicle] / 10 : 0) }
  private command(dt: number, prey: Squad[], wings: Squad[]) {
    const { list, byId } = this.squads, { ground, core } = this.map
    const sent = new Map<number, number>()
    for (const q of list) if (q.side && q.mode === 'charge' && q.target) sent.set(q.target, (sent.get(q.target) ?? 0) + this.worthOf(q))
    let home = 2
    for (const q of [...list]) {
      if (!q.side || !q.count) continue
      const camp = q.levy ? undefined : this.byId(q.home), how: Stance = camp ? this.stanceOf(camp) : 'charge'
      let game = q.air ? wings : prey
      if (q.levy) {
        // Militia only fight what they find where they come up, and are gone again when it is over.
        game = prey.filter(o => Math.hypot(o.x - q.x, o.z - q.z) < 20 + o.len)
        if (q.levy < .01 || !game.length && (q.think -= dt) < -2) { this.disband(q); continue }
      } else if (camp && how !== 'charge') {
        game = this.games.get(camp.id) ?? []
        // On their way they deal with whatever they run into.
        if (!game.length && q.mode !== 'muster') game = prey.filter(o => Math.hypot(o.x - q.x, o.z - q.z) < 6)
      }
      if (!game.length) {
        // Militia have no home to go to.
        if (q.mode === 'charge') { if (!q.levy && (q.think -= dt) < -.8 && home > 0) { home--; this.goHome(q, this.hasPlace(q, camp)) } }
        else if (q.mode === 'march' && q.ri >= q.route.n - 1.6) this.fallIn(q)
        else if (q.mode === 'march' && !q.air && this.wedged(q, dt)) {
          if (camp) { this.burrow(q, camp); continue }
          this.goHome(q, true)
        }
        q.near = false
        q.target = 0
        continue
      }
      if (q.mode !== 'charge') {
        const b = camp
        if (b?.guard === q.id) b.guard = 0
        const caught = q.lurks && b && this.ripe.get(b.id)
        if (caught) this.spring(q, caught)
        q.lurks = false
        q.mode = 'charge'; q.enter = false; q.target = 0; q.think = 0
        if (how === 'flank' && b) {
          // Those who stood on parade together go round both sides.
          const files = q.def.big ? 2 : q.def.r > .5 ? 3 : 4
          q.wing = b.wing = -(b.wing || 1)
          q.tie = this.tie(b, q.wing)
          if (b.outTo !== q.id && q.count >= 12) this.squads.part(q, files, { wing: -q.wing, tie: this.tie(b, -q.wing) })
        } else if (b?.outTo !== q.id) q.full = Math.max(q.full, q.def.big ? 2 : Math.min(12, Math.round(Math.sqrt(q.count * 2))))
      }
      q.think -= dt
      let t = q.target ? byId.get(q.target) : undefined
      if (t && !t.count && t.vehicle < 0) t = undefined
      if (t && q.think > 0) { q.near = Math.hypot(t.x - q.x, t.z - q.z) < 9 + t.len + q.len; continue }
      if (!t || q.think <= 0) {
        const here = q.air ? Math.hypot(q.x - core.x, q.z - core.z) : this.toCore.at(q.x, q.z), mine = this.worthOf(q)
        let best = Infinity
        for (const o of game) {
          const gone = (sent.get(o.id) ?? 0) - (o.id === q.target ? mine : 0), d = Math.hypot(o.x - q.x, o.z - q.z)
          // The foremost come first; those already behind us or already met by enough of us can wait.
          const s = o.rem + d * .45 + (gone > this.worthOf(o) * 1.5 ? 45 : 0) + (!q.air && how !== 'ambush' && o.rem < here - 5 ? 16 + (here - o.rem) * .6 : 0) - (o.id === q.target ? 6 : 0)
            - (how === 'flank' && (o.def.pikes || o.cover?.kind === 'shields') ? 12 : 0)
          if (s < best) { best = s; t = o }
        }
        if (!t) continue
        if (t.id !== q.target) {
          if (q.target) sent.set(q.target, (sent.get(q.target) ?? 0) - mine)
          sent.set(t.id, (sent.get(t.id) ?? 0) + mine)
          q.target = t.id
        }
      }
      const line = how === 'hold' ? this.lineOf(camp) : Infinity
      const round = how === 'flank' ? this.swing(q, t!, prey) : null, p = round ?? (how === 'ambush' ? this.tail(q, t!) : this.opening(q, t!, line - t!.rem)), bd = Math.hypot(p.x - q.x, p.z - q.z)
      const ahead = round?.wide ? 0 : clamp(bd / (q.speed + t!.v), 0, 2) * t!.v * (q.air ? 1 : .6)
      const tx = p.x + t!.dx * ahead, tz = p.z + t!.dz * ahead
      // On its way round a block keeps its ranks: whoever breaks out now would run into the front.
      q.near = bd < 12 && !round?.wide
      let direct = q.air || bd < (round?.wide ? 24 : 16)
      if (!q.air && direct) for (let k = 1; k < 8 && direct; k++) { const x = q.x + (tx - q.x) * k / 8, z = q.z + (tz - q.z) * k / 8; if (ground.clearAt(x, z) < q.hw * .6 + .3 || ground.occ[ground.cell(x, z)]) direct = false }
      if (direct && round?.wide) {
        q.over = 0
        if (bd > .6) this.take(q, straightRoute(q.x, q.z, tx, tz))
        q.think = .3 + (q.id % 5) * .03
      } else if (direct) {
        // Straight through it, and out on the other side. Whoever holds a tower goes no further than that.
        const l = Math.hypot(tx - q.x, tz - q.z) || 1
        q.over = clamp(line - t!.rem, .5, 7)
        this.take(q, straightRoute(q.x, q.z, tx + (tx - q.x) / l * q.over, tz + (tz - q.z) / l * q.over))
        q.think = .4 + (q.id % 5) * .03
      } else {
        q.over = 0
        this.take(q, layRoute(ground, round?.wide ? this.fieldTo(-9000 - q.id, tx, tz) : this.fieldTo(t!.id, t!.x, t!.z), q.x, q.z, 1, { passes: 12 }))
        q.think = .8 + Math.min(1, bd * .015) + (q.id % 5) * .05
      }
    }
    if (this.tick % 20 === 0) this.squads.merge(96)
  }
  /** Where to hit a block: head on or in a flank, wherever nobody else is going already. That way several blocks close in on one at once. Those who hold a tower only go for as much of it as has come past. */
  private opening(q: Squad, t: Squad, past: number): Point {
    const rivals = this.squads.list.filter(o => o !== q && o.side && o.target === t.id && o.mode === 'charge' && (o.rem < q.rem || o.rem === q.rem && o.id < q.id))
    const wide = t.hw > q.hw + .8
    let best: Point = { x: t.x, z: t.z }, bs = Infinity
    for (const [d, lat] of [...(wide ? [[-.3, -t.hw * .5], [-.3, t.hw * .5]] : [[-.3, 0]]), [t.len * .3, -t.hw], [t.len * .3, t.hw], [t.len * .8, -t.hw], [t.len * .8, t.hw]]) {
      if (d > Math.max(0, past)) continue
      const p = this.squads.place(t, d, lat)
      let s = Math.hypot(p.x - q.x, p.z - q.z) + Math.max(0, d) * .7 - (Math.abs(q.hitD - d) < .5 && q.hitL * lat >= 0 ? 2.5 : 0)
      for (const o of rivals) { const e = this.squads.place(t, o.hitD, o.hitL), need = (q.hw + o.hw) * .95; s += Math.max(0, need - Math.hypot(p.x - e.x, p.z - e.z)) * 3 }
      if (s < bs) { bs = s; best = p; q.hitD = d; q.hitL = lat }
    }
    return best
  }
  /** The way round a block: first to a spot beside its road, further down and clear of it, and once its front has gone by straight into its side. Null while it is far away, or when there is no room to let it pass. */
  private swing(q: Squad, t: Squad, prey: Squad[]): Point & { wide: boolean } | null {
    const { ground } = this.map, { route: r } = t, rx = q.x - t.x, rz = q.z - t.z, gap = Math.hypot(rx, rz)
    if (gap > 48 + t.len) return null
    const ahead = rx * t.dx + rz * t.dz, lat = rx * t.dz - rz * t.dx - t.off, out = t.hw + q.hw + 1.8
    const free = (x: number, z: number) => ground.inside(x, z) && ground.clearAt(x, z) >= q.hw + .1 && !ground.occ[ground.cell(x, z)]
    if (ahead < -Math.min(2, t.len * .3 + .6) && (Math.abs(lat) > t.hw * .6 || ahead < -t.len)) return { ...this.squads.place(t, clamp(2.5 - ahead, t.len * .3, t.len * .85), Math.sign(lat || 1) * t.hw * .4), wide: false }
    for (const side of [q.wing || 1, -(q.wing || 1)]) {
      // Where two walk abreast there is no way in between them.
      if (prey.some(o => o !== t && Math.abs(o.rem - t.rem) < o.len + t.len + 3 && (o.off - t.off) * side > .5 && Math.abs(o.off - t.off) < out + o.hw)) continue
      // Somebody else holds it up already: along its side, as far as the middle.
      if (t.v < 1.4 && this.clock - t.fray < 1.5 && lat * side > t.hw) { const p = this.squads.place(t, Math.max(2.4, t.len * .45), side * out); if (free(p.x, p.z)) { q.wing = side; return { ...p, wide: true } } }
      for (const late of [2, 5, 8]) {
        let time = gap / (q.speed + t.v), x = 0, z = 0, i = 0
        for (let k = 0; k < 3; k++) {
          i = Math.min(r.n - 2, Math.max(1, Math.round(t.ri + t.v * time + late)))
          const dx = r.x[i + 1] - r.x[i - 1], dz = r.z[i + 1] - r.z[i - 1], l = Math.hypot(dx, dz) || 1, off = t.off + side * out
          x = r.x[i] + dz / l * off; z = r.z[i] - dx / l * off
          time = Math.hypot(x - q.x, z - q.z) / q.speed
        }
        if (i > r.n - 12 || !free(x, z)) continue
        q.wing = side
        return { x, z, wide: true }
      }
    }
    return null
  }
  /** The back of a block that has walked past an ambush. */
  private tail(q: Squad, t: Squad): Point {
    const lat = (q.x - t.x) * t.dz - (q.z - t.z) * t.dx - t.off
    return this.squads.place(t, t.len + .6, clamp(lat, -t.hw, t.hw) * .6)
  }
  /** Out of the hiding place: everybody runs, the first blow counts for more, and whoever has just walked past freezes at the war cry. */
  private spring(q: Squad, caught: Squad[]) {
    const { crowd: c } = this
    for (const o of caught) { const p = this.squads.centre(o); this.startle(o, p.x, p.z) }
    for (const i of q.slots) if (i >= 0) { c.mark[i] |= 2; c.slowK[i] = DASH.haste; c.slowT[i] = DASH.last }
    this.emit({ k: 'spring', x: q.x, z: q.z, r: q.hw + 1, n: q.count })
  }
  /** An ambush falls on a block: everybody in it freezes and then stumbles about for a while. */
  private startle(q: Squad, x: number, z: number) {
    if (q.dazed > this.clock) return
    const { stun, slow, upset } = surprise(this.studies), { crowd: c } = this
    q.dazed = this.clock + 7
    q.upset = this.clock + upset
    for (const i of [...q.slots, q.vehicle]) if (i >= 0) {
      const k = c.big[i] ? .35 : 1, keep = c.big[i] ? .8 : .6
      c.stunT[i] = Math.max(c.stunT[i], stun * k)
      c.slowK[i] = c.slowT[i] > 0 ? Math.min(c.slowK[i], keep) : keep
      c.slowT[i] = Math.max(c.slowT[i], (stun + slow) * k)
    }
    this.emit({ k: 'ambush', x, z, r: q.hw + 1, n: q.count })
  }
  /** Whether there is room for a block at the place its camp has been given in the field. */
  private hasPlace(q: Squad, b?: Building) {
    if (!b?.post || !this.stationed(b)) return false
    let n = q.count
    for (const o of this.squads.list) if (o.side && o !== q && o.home === b.id && (o.id === b.guard || o.mode === 'march' && !o.enter)) n += o.count
    return n <= b.post.files * b.post.rows * 1.3 && n + b.stock + b.out <= Math.round(b.camp!.cap)
  }
  /** Whether a block on its way home is no further on than it was a while ago: mechs between two corners, or anybody behind them. They may well be hopping about there. */
  private wedged(q: Squad, dt: number) {
    if ((q.rest += dt) < WEDGED.time) return false
    const { x, z } = this.squads.centre(q), still = Math.hypot(x - q.goalX, z - q.goalZ) < WEDGED.step
    q.goalX = x; q.goalZ = z; q.rest = 0
    return still
  }
  /** Down into the tunnel. It leads militia away, and everybody else to their own camp, as long as there are beds. */
  private disband(q: Squad) {
    const b = q.levy ? undefined : this.byId(q.home)
    let beds = b?.camp ? Math.round(b.camp.cap) - this.resting(b) + (q.enter ? 0 : q.count) : 0
    this.puff(q)
    for (const i of [...q.slots]) if (i >= 0) { this.squads.leave(i); this.crowd.remove(i); if (beds-- > 0) b!.stock++ }
  }
  /** Whoever cannot get home on top takes the tunnel as well: into the camp, or to the place where they are to stand. */
  private burrow(q: Squad, b: Building) {
    const { post } = b
    if (q.enter || !post) { this.disband(q); return }
    this.puff(q)
    q.x = post.x; q.z = post.z; q.dx = post.dx; q.dz = post.dz; q.off = q.lane = q.v = 0
    if (q.count > post.files) this.squads.reform(q, post.files)
    this.squads.layTrail(q)
    this.squads.settle(q)
    this.puff(q)
    this.fallIn(q)
  }
  private puff(q: Squad) { const p = this.squads.centre(q); this.emit({ k: 'disband', x: p.x, z: p.z, r: Math.max(q.hw, q.len / 2) + .5, n: q.count }) }
  /** Gives a block a new way. If it leads off to the side of a standing block, or back past a marching one, the block draws up facing that way first. */
  private take(q: Squad, route: Route) {
    this.squads.centreOn(q)
    const i = Math.min(route.n - 1, 4), dx = route.x[i] - q.x, dz = route.z[i] - q.z, l = Math.hypot(dx, dz), turn = l > .5 ? (dx * q.dx + dz * q.dz) / l : 1
    if ((turn < -.35 || turn < .6 && q.v < .8) && this.byId(q.home)?.outTo !== q.id) this.squads.rally(q, dx, dz)
    q.route = route
    q.ri = nearestOn(route, q.x, q.z, 0, Math.min(route.n - 1, 24)).index
  }
  /** Back through the door of its camp, or from the door out to the parade ground. */
  private goHome(q: Squad, parade = false) {
    let b = this.byId(q.home)
    if (!b?.camp) b = this.buildings.filter(o => o.camp && !!UNITS[o.camp.unit].air === q.air).sort((a, c) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(c.x - q.x, c.z - q.z))[0]
    if (!b) { q.mode = 'muster'; return }
    if (q.home !== b.id) { q.home = b.id; q.tie = this.tie(b) }
    if (q.mode !== 'march') { const p = this.squads.centre(q); q.goalX = p.x; q.goalZ = p.z; q.rest = 0 }
    q.mode = 'march'
    q.over = q.target = q.think = 0
    q.enter = !parade || !b.post
    const front: Point = !q.enter ? b.post! : q.air ? b : this.doorstep(b, .8)
    this.take(q, q.air ? straightRoute(q.x, q.z, front.x, front.z) : layRoute(this.map.ground, this.fieldTo((q.enter ? -2000 : -2) - b.id, front.x, front.z), q.x, q.z, 1, { passes: 12, end: front }))
    q.rem = q.route.n
  }
  /** A block at the end of its way home: it goes inside, takes its place on parade, or joins those standing there. */
  private fallIn(q: Squad) {
    const b = this.byId(q.home)
    if (!b?.camp) { q.mode = 'muster'; return }
    const inside = q.enter || !b.post, at: Point = !inside ? b.post! : q.air ? b : this.doorstep(b, .3)
    q.think += 4 * DT
    // The place was moved, or taken away, while they were on their way.
    if (inside !== q.enter || Math.hypot(q.x - at.x, q.z - at.z) > 5) { if (q.think > .5) this.goHome(q, !inside); return }
    if (inside) {
      // If somebody stands in the doorway they are let in from further and further away: nobody waits for ever, or everybody behind him would.
      const { crowd: c } = this, door = 2.4 + q.def.r, reach = door + Math.max(0, q.think - 1.5) * 2
      let beds = Math.round(b.camp.cap) - this.resting(b)
      for (const i of [...q.slots]) {
        const far = i < 0 ? Infinity : Math.hypot(c.x[i] - at.x, c.z[i] - at.z)
        if (far > reach) continue
        if (far < door) q.think = 0
        this.squads.leave(i)
        c.remove(i)
        // Whoever finds the camp full has served his time.
        if (beds-- > 0) b.stock++
      }
      return
    }
    const guard = b.guard ? this.squads.byId.get(b.guard) : undefined, p = b.post!
    if (guard && guard !== q) {
      this.squads.pour(q, guard)
      if (b.outTo === q.id) b.outTo = guard.id
      return
    }
    q.mode = 'muster'
    q.lurks = this.stanceOf(b) === 'ambush'
    b.guard = q.id
    q.x = p.x; q.z = p.z
    q.dx = p.dx; q.dz = p.dz; q.off = q.lane = 0; q.v = 0
    q.full = p.files
    if (q.count > p.files) this.squads.reform(q, p.files)
    this.squads.layTrail(q)
  }
  /** Defenders close to the enemy break ranks for the last few steps and run straight at a body. */
  private takeAim(any: boolean) {
    const { crowd } = this
    for (const q of this.squads.list) {
      if (!q.side) continue
      const layer = q.air ? FOE_AIR : FOE, reach = q.air ? 6 : q.def.big ? 5 : 3.4
      for (let k = 0; k < q.slots.length; k++) {
        const i = q.slots[k]
        if (i < 0) continue
        const a = crowd.aim[i]
        if (!any || !q.near) { crowd.aim[i] = -1; continue }
        if (a >= 0 && crowd.alive[a] && crowd.layer[a] === layer && Math.hypot(crowd.x[a] - crowd.x[i], crowd.z[a] - crowd.z[i]) < reach + 2.5 && (i + this.tick) % 4) continue
        crowd.aim[i] = crowd.nearest(layer, crowd.x[i], crowd.z[i], reach)
      }
    }
  }

  // ---- bodies meet -----------------------------------------------------------------------------------------------------

  private lightFalls(now = false) {
    if (this.tick % 12 && !now) return
    const { boonAtk, boonHp, boonBack, covered, crowd } = this
    boonAtk.fill(0); boonHp.fill(0); boonBack.fill(0); covered.fill(0)
    for (const b of this.buildings) {
      const s = b.tower
      if (!s || b.raise > 0) continue
      const m = crowd.around(ALLY, b.x, b.z, COVER)
      for (let k = 0; k < m; k++) covered[crowd.found[k]] = 1
      if (!s.auraAtk) continue
      for (const layer of [ALLY, ALLY_AIR]) {
        const n = crowd.around(layer, b.x, b.z, s.range * .8)
        for (let k = 0; k < n; k++) {
          const i = crowd.found[k]
          boonAtk[i] = Math.max(boonAtk[i], s.auraAtk); boonHp[i] = Math.max(boonHp[i], s.auraHp); boonBack[i] = Math.max(boonBack[i], s.auraBack)
        }
      }
    }
    const { i: at } = this.ace('tambour')
    if (this.morale > 0 && at >= 0) for (const layer of [ALLY, ALLY_AIR]) {
      const n = crowd.around(layer, crowd.x[at], crowd.z[at], ACE_PLANS.tambour.reach)
      for (let k = 0; k < n; k++) { const i = crowd.found[k]; boonAtk[i] += MORALE.might; boonHp[i] += MORALE.grit }
    }
  }
  private clash(dt: number) {
    const { crowd: c } = this, { n, alive, foe, press, big, layer, swing } = c
    for (let i = 0; i < n; i++) {
      if (!alive[i]) continue
      if (swing[i] > 0) swing[i] -= dt
      const j = foe[i]
      if (j < 0 || !alive[j]) { if (press[i] > 0) press[i] = 0; else if (press[i] < 0) press[i] = Math.min(0, press[i] + dt); continue }
      press[i] += dt
      if (press[i] < (big[i] ? BIG_BLOW : BLOW) + (i % 5) * .012) continue
      const ally = layer[i] & 1
      // A pair that looks at each other settles it once, from the defender's side.
      if (!ally && foe[j] === i) continue
      this.trade(ally ? i : j, ally ? j : i)
      press[i] = -.12
    }
  }
  /** Two bodies hit each other until one of them is gone. */
  private trade(a: number, f: number) {
    const { crowd: c } = this, hero = this.solo(a), s = hero ? undefined : this.campOf(a), own = a === this.hero.i ? 'hero' : 'troops'
    const q = this.squads.byId.get(c.squad[f]), cover = q?.cover
    const from = q && !q.air ? this.bearing(q, a, f) : FRONT, skill = hero || !q || q.air ? null : this.edgeAt(a, from), pikes = !!c.def[f].pikes && from === FRONT
    let da = c.atk[a] * (1 + this.boonAtk[a]) * (c.big[f] && s ? s.vsBig : 1) * (c.weakT[f] > 0 ? 1.25 : 1) * (this.drums > 0 && !hero ? DRUMS.might : 1) * (skill ? skill.atk : 1) * (pikes ? PIKES.parry : 1)
    if (c.mark[a] & 1 && s) { da *= 1 + s.charge; c.mark[a] &= ~1 }
    const sprung = !hero && (c.mark[a] & 2) > 0
    if (sprung) { c.mark[a] &= ~2; da *= surprise(this.studies).might }
    const { cleave } = c.def[f], blow = c.atk[f] * (c.slowK[f] > 1 ? DRUM.might : 1) * (cleave && c.hp[f] < c.maxHp[f] * .5 ? 1.5 : 1) * (pikes ? PIKES.might : 1)
    const df = blow * (skill ? skill.taken : 1) / (1 + this.boonHp[a])
    c.swing[a] = c.swing[f] = .22
    if (q) { q.fray = this.clock; if (hero || q.air || !this.loose(a)) q.pin = this.clock }
    // A shield wall looks one way: whoever comes from beside or behind strikes the bodies themselves.
    const sheltered = cover && f !== q!.vehicle && !(cover.kind === 'shields' && from !== FRONT)
    const pool = sheltered ? Math.max(1, cover.kind === 'vehicle' ? c.hp[q!.vehicle] : cover.hp) : c.hp[f]
    const force = sheltered || (q && f === q.vehicle) ? da * (s ? s.vsCover : 1) * .7 : da
    const t = Math.min(1, pool / force, c.hp[a] / df)
    // One against a crowd: in the crush of a charge the hero is struck by more than the one in front.
    c.hp[a] -= df * (hero ? Math.max(t, .45) : t)
    const { x, z } = c
    if (sheltered) this.batter(q!, force * t, x[f], z[f], own)
    else {
      c.hp[f] -= force * t
      if (s?.slow) { c.slowT[f] = 1.3; c.slowK[f] = Math.min(c.slowT[f] > 0 ? c.slowK[f] : 1, 1 - s.slow) }
      // Whoever carries a keg goes off at the first touch.
      if (c.hp[f] <= .01 || c.def[f].powder) {
        if (this.covered[a]) this.tally.guarded++
        if (sprung) this.tally.sprung++
        if (from === BACK) this.tally.behind++
        else if (from === SIDE) this.tally.flanked++
        this.slay(f, 'clash', 0, 0, own)
      }
    }
    if (s?.sweep) {
      const m = c.around(c.layer[f], x[a], z[a], 1.7)
      let left = s.sweep
      for (let k = 0; k < m && left > 0; k++) { const o = c.found[k]; if (o === f) continue; left--; hurt(this, o, da * .6, 'charge') }
    }
    if (c.hp[a] <= .01) this.fall(a, x[f], z[f])
    if (cleave && c.alive[f]) {
      const m = c.around(c.layer[f] | 1, x[f], z[f], 1.5), near = Array.from(c.found.subarray(0, m))
      for (let k = 0, left = cleave; k < m && left > 0; k++) if (near[k] !== a) { left--; harry(this, near[k], blow * .6, x[f], z[f], 1.2) }
    }
  }
  /** Whether a defender's blow comes from before, beside or behind the block a body marches in. In the crush everybody faces everywhere, so what counts is where his own block first broke in. */
  private bearing(q: Squad, a: number, f: number) {
    // In the confusion of an ambush nobody knows any more where the front is: every blow comes from behind.
    const from = this.quarter(q, a, f)
    return q.upset > this.clock ? BACK : from
  }
  private quarter(q: Squad, a: number, f: number) {
    const { x, z, squad } = this.crowd, own = this.squads.byId.get(squad[a])
    if (own && own.foeId === q.id && this.clock - own.foeT < 3) { own.foeT = this.clock; return own.foeSide }
    // Which edge of the block he stands outside of, and by how much.
    const d = Math.min(q.len, Math.hypot(q.x - x[f], q.z - z[f])), at = this.squads.place(q, d, 0), way = this.squads.heading(q, d), dx = x[a] - at.x, dz = z[a] - at.z
    const along = d - (dx * way.x + dz * way.z), before = -along, beside = Math.abs(dx * way.z - dz * way.x) - q.hw, behind = along - q.len
    // Whoever falls on the last ranks has come from behind, whichever corner he took.
    const side = behind > before && behind > -Math.max(1, q.len * .25) ? BACK : beside > before && beside > -.6 ? SIDE : FRONT
    if (own) { own.foeId = q.id; own.foeSide = side; own.foeT = this.clock }
    return side
  }
  /** Whether a soldier is off on a charge. Everybody else keeps formation, and only they make use of tactics. */
  loose(i: number) { return this.squads.byId.get(this.crowd.squad[i])?.tie === 'charge' }
  /** What the lessons of the university are worth to one soldier where he stands. */
  private edgeAt(a: number, from: number) {
    if (this.lore.of !== this.studies) this.lore = { of: this.studies, edges: [false, true].flatMap(l => [FRONT, SIDE, BACK].flatMap(k => [false, true].flatMap(c => [false, true].map(r => edge(k, c, r, this.studies, l))))) }
    const { ground } = this.map, x = this.crowd.x[a], z = this.crowd.z[a], rough = ground.clearAt(x, z) < ROUGH || ground.inside(x, z) && ground.nearWall[ground.cell(x, z)] === 1
    return this.lore.edges[(this.loose(a) ? 12 : 0) + from * 4 + (this.covered[a] ? 2 : 0) + (rough ? 1 : 0)]
  }
  /** Harm to whatever shelters a block. */
  batter(q: Squad, dmg: number, x: number, z: number, source?: string) {
    const cover = q.cover
    if (!cover) return
    if (cover.hit > .12) { cover.hit = 0; this.emit({ k: cover.kind === 'ward' ? 'wardhit' : 'shieldhit', x, z, y: 1 }) }
    if (cover.kind === 'vehicle') {
      const v = q.vehicle
      if (v < 0) { q.cover = null; return }
      this.crowd.hp[v] -= dmg * SHELTER.vehicle
      cover.max = this.crowd.maxHp[v]
      cover.hp = this.crowd.hp[v]
      if (this.crowd.hp[v] <= 0) this.slay(v, 'blast', 0, 0, source)
      return
    }
    cover.hp -= dmg
    if (cover.hp > 0) return
    const p = this.squads.centre(q)
    this.emit({ k: cover.kind === 'ward' ? 'wardbreak' : 'shieldbreak', x: p.x, z: p.z, r: Math.max(q.hw, q.len / 2) + 1 })
    q.cover = null
  }
  /** A foe is gone: bounty, its place in the ranks, and a puff for the screen. */
  slay(i: number, how: string, fx = 0, fz = 0, source?: string) {
    const { crowd: c } = this
    if (!c.alive[i]) return
    const d = c.def[i], q = this.squads.byId.get(c.squad[i])
    this.gold += this.bounty(d, q)
    this.tally.slain++
    const kind = d.kind as FoeKind, from = source || (how === 'clash' || how === 'charge' ? 'troops' : 'other')
    this.tally.kinds[kind] = (this.tally.kinds[kind] ?? 0) + 1
    this.tally.sources[from] = (this.tally.sources[from] ?? 0) + 1
    if (q?.chief) this.tally[q.chief.rank]++
    if (how === 'clash' || how === 'charge') this.tally.byTroops++
    else this.tally.byTowers++
    this.emit({ k: 'die', x: c.x[i], z: c.z[i], y: d.y ?? 0, a: c.hd[i], kind: d.kind, vx: fx, vz: fz, side: 0, r: d.r, pts: undefined, n: how === 'clash' || how === 'charge' ? 0 : how === 'blast' ? 1 : how === 'fire' ? 2 : how === 'pit' ? 4 : 3 })
    this.squads.leave(i)
    if (q && q.cover?.kind === 'vehicle' && q.vehicle < 0) { q.cover = null; q.split = 0; q.lead = 0; q.speed = q.def.speed; this.squads.measure(q); this.emit({ k: 'wreck', x: c.x[i], z: c.z[i], a: c.hd[i], kind: d.kind }) }
    if (d.powder) ignite(this, i)
    c.remove(i)
  }
  /** A defender is gone, struck from a point: `how` is 0 in a clash and 1 when the blow sends it flying. */
  fall(i: number, x: number, z: number, how = 0) {
    const { crowd: c } = this, d = c.def[i], s = this.campOf(i)
    if (!c.alive[i]) return
    this.emit({ k: 'die', x: c.x[i], z: c.z[i], y: d.y ?? 0, a: c.hd[i], kind: d.kind, side: 1, r: d.r, n: how, id: c.home[i], vx: (c.x[i] - x) * .6, vz: (c.z[i] - z) * .6 })
    if (i === this.hero.i) {
      this.tally.heroFalls++
      this.hero.i = -1
      this.hero.away = HERO.respawn * .85 ** (this.studies['hero-life'] ?? 0)
      this.hero.work = []
      this.hero.route = null
      this.emit({ k: 'herofall', x: c.x[i], z: c.z[i] })
      this.revision++
      c.remove(i)
      return
    }
    if (c.home[i] < -1) { this.mourn(this.aces.find(a => a.i === i)!); c.remove(i); return }
    this.tally.fallen++
    const hx = c.x[i], hz = c.z[i], layer = c.layer[i], back = (s?.back ?? 0) + this.boonBack[i]
    if (back && this.rng.next() < back) { const b = this.byId(c.home[i]); if (b && s) b.stock++ }
    this.squads.leave(i)
    c.remove(i)
    if (s?.burst) { this.emit({ k: 'burst', x: hx, z: hz, y: d.y ?? 0, r: s.burstR, kind: d.kind }); blast(this, hx, hz, s.burstR, s.burst, 'blast', { air: layer === ALLY_AIR, ground: layer === ALLY, push: 1.2, source: 'troops' }) }
  }

  /** One of the four has fallen, and what he had going stops at once. */
  private mourn(a: Ace) {
    const { x, z } = this.crowd
    this.tally.aceFalls++
    this.emit({ k: 'acefall', x: x[a.i], z: z[a.i], kind: a.kind })
    Object.assign(a, { i: -1, away: this.aceStats(a.kind).train, wait: 0, route: null, job: null, dug: 0 })
    if (a.kind === 'tambour') this.morale = 0
    else if (a.kind === 'sergeant') this.drill = 0
    else if (a.kind === 'engineer') this.golden = 0
    this.revision++
  }

  private wearOff(dt: number) {
    const { crowd: c } = this, { n, alive, slowT, slowK, stunT, burnT, burnD, weakT } = c
    for (let i = 0; i < n; i++) {
      if (!alive[i]) continue
      if (slowT[i] > 0 && (slowT[i] -= dt) <= 0) slowK[i] = 1
      if (stunT[i] > 0) stunT[i] -= dt
      if (weakT[i] > 0) weakT[i] -= dt
      if (burnT[i] > 0) {
        burnT[i] -= dt
        const q = this.squads.byId.get(c.squad[i])
        if (q?.cover && i !== q.vehicle) { burnT[i] = 0; continue }
        c.hp[i] -= burnD[i] * dt
        if (c.hp[i] <= 0) this.slay(i, 'fire', 0, 0, c.burnSource[i])
      }
    }
    for (const q of this.squads.list) if (q.cover) {
      q.cover.hit += dt
      if (q.cover.kind === 'vehicle' && q.vehicle >= 0) { q.cover.max = c.maxHp[q.vehicle]; q.cover.hp = c.hp[q.vehicle] }
    }
    this.core.hurt += dt
    this.core.fired += dt
  }

  /** Whoever runs into a wall tears it down, with the weight of the whole block behind; a building only suffers when it stands in the only way, or holds somebody up for good. */
  private siege(dt: number) {
    const { crowd: c } = this, { n, alive, layer, touch, touchId } = c, { byId, list } = this.squads, hands: number[] = []
    if (!this.walls.length && !this.buildings.length) return
    for (const q of list) q.atWall = 0
    for (let i = 0; i < n; i++) {
      if (!alive[i] || layer[i] !== FOE || !touch[i] || c.stunT[i] > 0) continue
      const q = byId.get(c.squad[i])
      if (!q) continue
      const powder = !!c.def[i].powder && !(q.cover && i !== q.vehicle)
      if (touch[i] === TOUCH_WALL) { if (powder) this.slay(i, 'blast'); else { q.atWall++; hands.push(i) } }
      else if (q.route.through.includes(touchId[i]) || q.stuck > 5) {
        const b = this.byId(touchId[i])
        if (!b) continue
        if (powder) { this.slay(i, 'blast'); continue }
        b.bashed = null
        b.hp -= c.def[i].siege * TRAMPLE * dt
        b.hurt = 0
        c.swing[i] = Math.max(c.swing[i], .1)
      }
    }
    for (const i of hands) {
      const w = this.walls.find(k => k.id === touchId[i]), q = byId.get(c.squad[i])!
      if (!w) continue
      // An engine that has broken through already lends a hand to the crew at its sides.
      const behind = q.def.siege * PUSH * Math.max(0, q.count - q.atWall) + (q.vehicle >= 0 && touch[q.vehicle] !== TOUCH_WALL ? c.def[q.vehicle].siege : 0)
      w.hp -= (c.def[i].siege + behind / q.atWall) * dt
      w.push = (c.z[i] - w.z) * w.c - (c.x[i] - w.x) * w.s < 0 ? -1 : 1
      if (w.hurt > 1.5) this.emit({ k: 'slam', x: w.x, z: w.z, a: Math.atan2(w.s, w.c), n: w.grade, side: w.push })
      w.hurt = 0
      this.siegeT = 1.2
      // Everybody strikes in a time of their own, and the big ones slowly.
      const big = c.big[i] === 1
      if ((this.tick + i * 7) % (big ? 30 : 15) === 0) { c.swing[i] = big ? .34 : .24; if (big) this.emit({ k: 'smite', x: w.x, z: w.z, n: w.grade, side: w.push, a: Math.atan2(w.s, w.c), r: c.r[i] }) }
    }
    for (let k = this.walls.length - 1; k >= 0; k--) {
      const w = this.walls[k]
      w.hurt += dt
      if (w.hp > 0) {
        // Mithril grows whole again once it is left alone. No wall ever harms the horde: it only holds it up.
        if (w.hp < w.max && w.hurt > 2 && WALLS[w.grade] === 'mithril') { w.hp = Math.min(w.max, w.hp + w.max * .025 * dt); if ((this.tick + w.id * 7) % 30 === 0) this.emit({ k: 'mend', x: w.x, z: w.z }) }
        continue
      }
      this.emit({ k: 'wallfall', x: w.x, z: w.z, a: Math.atan2(w.s, w.c), n: w.grade, side: w.push })
      this.walls.splice(k, 1)
      this.wallsDirty = true
    }
    for (let k = this.buildings.length - 1; k >= 0; k--) {
      const b = this.buildings[k]
      if (b.hp > 0) continue
      this.emit({ k: 'ruin', x: b.x, z: b.z, r: b.half, kind: b.kind, by: b.bashed ?? undefined })
      this.tally.razed++
      this.gold += this.owed(b)
      this.drop(b)
    }
  }

  /** Foes that reach the core throw themselves at it. */
  private arrive() {
    const { crowd: c, core } = this, { x: cx, z: cz } = this.map.core
    const shield = Math.max(.35, 1 - .09 * (this.studies['core-guard'] ?? 0)), bite = this.level.bite(this.wave - 1)
    let last = this.wave
    for (const layer of [FOE, FOE_AIR]) {
      const m = c.around(layer, cx, cz, CORE.radius + .2)
      for (let k = 0; k < m; k++) {
        const i = c.found[k], d = c.def[i]
        if (!c.alive[i]) continue
        const share = d.big ? .35 + .65 * c.hp[i] / c.maxHp[i] : 1
        const harm = d.core * share * shield * bite, kind = d.kind as FoeKind, band = this.squads.byId.get(c.squad[i]), wave = band?.wave ?? this.wave - 1, purse = this.purses.find(p => p.wave === wave)
        last = wave + 1
        if (purse) purse.lost += this.bounty(d, band)
        core.hp -= harm
        core.hurt = 0
        this.harm[kind] = (this.harm[kind] ?? 0) + harm
        this.tally.leaked++
        const gate = band?.entry ?? 0
        this.tally.breaches[gate] = (this.tally.breaches[gate] ?? 0) + 1
        this.tally.leaks[d.kind as FoeKind] = (this.tally.leaks[d.kind as FoeKind] ?? 0) + 1
        this.emit({ k: 'corehit', x: c.x[i], z: c.z[i], y: d.y ?? 0, a: c.hd[i], kind: d.kind, r: d.r })
        this.squads.leave(i)
        const q = this.squads.byId.get(c.squad[i])
        if (q && q.cover?.kind === 'vehicle' && q.vehicle < 0) { q.cover = null; q.split = 0; q.lead = 0; this.squads.measure(q) }
        c.remove(i)
        const notch = core.max * CRACKS.at[core.cracks]
        if (core.hp <= notch) { core.hp = notch; this.blame(last); this.crack(); return }
      }
    }
    if (core.hp <= 0) {
      core.hp = 0
      this.blame(last)
      this.phase = 'lost'
      this.revision++
      this.emit({ k: 'lost', x: cx, z: cz })
    }
  }
  /** Puts down who did the most harm since the last time. */
  private blame(wave: number) {
    const [kind] = Object.entries(this.harm).reduce((a, b) => (b[1] > a[1] ? b : a), ['grunt', 0])
    this.tally.rifts.push({ wave, kind: kind as FoeKind })
    this.harm = {}
  }
  /** The crystal cracks, and what bursts out of it sweeps the ground around. */
  private crack() {
    const { crowd: c, core } = this, { x, z } = this.map.core, { reach, harm, stun } = CRACKS
    core.cracks++
    blast(this, x, z, reach, harm * this.strength(Math.max(0, this.wave - 1)), 'blast', { air: true, flat: true, push: 5, source: 'core' })
    for (const layer of [FOE, FOE_AIR]) for (let k = 0, m = c.around(layer, x, z, reach); k < m; k++) { const i = c.found[k]; c.stunT[i] = Math.max(c.stunT[i], stun * (c.big[i] ? .6 : 1)) }
    this.emit({ k: 'rift', x, z, r: reach, n: core.cracks })
    this.revision++
  }
  private sweepUp() {
    const { list } = this.squads
    this.tally.peakTroops = Math.max(this.tally.peakTroops, this.crowd.count[ALLY] + this.crowd.count[ALLY_AIR] - Number(this.hero.i >= 0) - this.aces.filter(a => a.i >= 0).length)
    let clear = this.wave
    for (const g of this.queue) clear = Math.min(clear, g.wave)
    this.tally.most = Math.max(this.tally.most, this.crowd.count[FOE] + this.crowd.count[FOE_AIR] + this.crowd.count[ALLY] + this.crowd.count[ALLY_AIR])
    for (let k = list.length - 1; k >= 0; k--) {
      const q = list[k]
      if (q.count > 0 || q.vehicle >= 0) { if (!q.side) clear = Math.min(clear, q.wave); continue }
      const b = q.side ? this.byId(q.home) : undefined
      if (b?.guard === q.id) b.guard = 0
      this.squads.remove(q)
    }
    // A core destroyed by the very last enemy has not survived that wave.
    if (this.phase !== 'playing') return
    this.tally.cleared = clear
    for (let k = this.purses.length - 1; k >= 0; k--) {
      const { wave, gold, whole, lost } = this.purses[k]
      if (wave >= clear) continue
      this.purses.splice(k, 1)
      // Nobody pays for those who got through to the core.
      const paid = Math.round(gold * Math.max(0, 1 - lost / whole))
      if (!paid) continue
      this.gold += paid
      this.emit({ k: 'purse', x: this.map.core.x, z: this.map.core.z, n: paid })
      this.revision++
    }
  }

  callHero() {
    const { core } = this.map, h = this.hero, up = this.upRoad(core.x, core.z)
    const x = core.x + up.dx * 4.5, z = core.z + up.dz * 4.5
    h.i = this.crowd.add(UNITS.hero, x, z, Math.atan2(up.dx, up.dz), 0, h.max, HERO.atk)
    this.crowd.home[h.i] = -1
    h.route = null
    h.away = 0
    this.boonAtk[h.i] = this.boonHp[h.i] = 0
    this.emit({ k: 'heroback', x, z })
    this.revision++
  }
  /** Puts one more piece of wall or a mine into the ground. */
  finish(w: Work) {
    if (w.do === 'wall') {
      const plan = WALL_PLANS[WALLS[w.grade]]
      if (this.gold < plan.cost || this.walls.length >= this.wallLimit) return false
      this.gold -= plan.cost
      this.tally.spent += plan.cost
      this.tally.field += plan.cost
      this.tally.walls++
      const hp = plan.hp * (1 + .22 * (this.studies.masonry ?? 0))
      this.walls.push({ id: this.seq++, x: w.x, z: w.z, c: w.c, s: w.s, grade: w.grade, hp, max: hp, hurt: 9, push: 1 })
      this.wallsDirty = true
      this.emit({ k: 'wall', x: w.x, z: w.z, a: Math.atan2(w.s, w.c), n: w.grade })
    } else {
      const plan = MINE_PLANS[w.kind]
      if (this.gold < plan.cost || this.mines.length >= this.mineLimit) return false
      this.gold -= plan.cost
      this.tally.spent += plan.cost
      this.tally.field += plan.cost
      this.tally.mines++
      this.mines.push({ id: this.seq++, kind: w.kind, x: w.x, z: w.z, arm: .6, fuse: -1 })
      this.emit({ k: 'mine', x: w.x, z: w.z, kind: w.kind })
    }
    this.revision++
    return true
  }
  /** Whether enemies stand where a wall piece should go. */
  crowded(x: number, z: number, reach: number) { return this.crowd.around(FOE, x, z, reach) > 0 }
  /** Sends him on without a word about his work. With no `passes` he keeps to the middle of every cell, which gets him through where a smooth way would cut a corner. */
  walkHero(x: number, z: number, passes?: number) { return this.sendHero(x, z, passes) }

  // ---- keeping a battle for later --------------------------------------------------------------------------------------

  /** Everything but the bodies in the field: soldiers count as back in their camps, and the horde will form up at its gates again. */
  pack(): Saved {
    const near = (v: number) => Math.round(v * 100) / 100, { list } = this.squads, home = new Map<number, number>()
    for (const b of this.buildings) if (b.camp) home.set(b.id, b.stock + b.out)
    for (const q of list) if (q.side && home.has(q.home)) home.set(q.home, home.get(q.home)! + q.count)
    // Skeletons go back into the ground: their master raises others.
    const own = (q: Squad) => q.def.kind === 'skeleton' ? 0 : q.slots.filter(i => i >= 0 && this.crowd.def[i] === q.def).length
    const again = list.filter(q => !q.side && (own(q) || q.vehicle >= 0)).sort((a, b) => a.rem - b.rem).map(q => ({
      at: 0, due: this.clock, wave: q.wave, kind: q.def.kind as FoeKind, count: own(q), files: q.full, gate: q.entry, lane: near(q.lane), ...(q.raider ? { raid: true, seen: true } : {}),
      ...(q.cover && q.cover.kind !== 'vehicle' ? { cover: q.cover.kind } : {}), ...(q.vehicle >= 0 ? { vehicle: this.crowd.def[q.vehicle].kind as 'ram' | 'wagon' } : {}),
    }))
    return {
      v: 1, map: this.level.map.seed, waves: this.level.waves.length, wave: this.wave, nextIn: near(this.nextIn), clock: near(this.clock), gold: near(this.gold), rng: this.rng.state,
      core: [near(this.core.hp), this.core.max, this.core.cracks], hero: [near(this.hero.i < 0 ? 0 : this.crowd.hp[this.hero.i]), near(this.hero.away)], studies: this.studies, tally: this.tally,
      queue: [...again, ...this.queue],
      buildings: this.buildings.map(b => ({
        id: b.id, kind: b.kind, x: b.x, z: b.z, level: b.level, spec: b.spec, skills: b.skills, hp: near(b.hp), spent: b.spent, raise: near(b.raise), turn: near(b.turn),
        stock: home.get(b.id) ?? 0, ready: near(b.ready), study: b.study && { ...b.study }, ...(b.next.length ? { next: [...b.next] } : {}),
        ...(b.stance && b.stance !== 'charge' ? { stance: b.stance } : {}), ...(b.ordered ? { ordered: true } : {}), ...(b.flag ? { flag: { x: near(b.flag.x), z: near(b.flag.z) } } : {}),
      })),
      walls: this.walls.map(w => [w.id, near(w.x), near(w.z), near(w.c), near(w.s), w.grade, near(w.hp), near(w.max)]),
      mines: this.mines.map(m => [m.kind, near(m.x), near(m.z)]),
      purses: this.purses.map(p => ({ ...p })), wait: { focus: near(this.wait.focus), drums: near(this.wait.drums), militia: near(this.wait.militia) },
      ...(this.aces.some(a => a.hired) ? { aces: this.aces.filter(a => a.hired).map(a => ({ kind: a.kind, hp: near(a.i < 0 ? 0 : this.crowd.hp[a.i]), away: near(a.away), wait: near(a.wait), ...(a.manual ? { manual: true } : {}) })) } : {}),
      ...(this.pits.length ? { pits: this.pits.map(p => [near(p.x), near(p.z), near(p.room), p.whole] as [number, number, number, number]) } : {}),
    }
  }
  static unpack(level: LevelDef, o: Saved): Battle {
    const b = new Battle(level)
    b.phase = 'playing'
    b.wave = o.wave; b.nextIn = o.nextIn; b.clock = o.clock; b.gold = o.gold; b.rng.state = o.rng
    b.studies = o.studies
    b.tally = { ...b.tally, ...o.tally }
    b.queue = o.queue
    b.purses = o.purses ?? []
    b.wait = { ...b.wait, ...o.wait }
    b.core.hp = o.core[0]; b.core.max = o.core[1]; b.core.cracks = o.core[2] ?? CRACKS.at.filter(k => o.core[0] <= o.core[1] * k).length
    for (const k of o.buildings) {
      const half = planOf(k.kind).size / 2
      const n: Building = { ...k, next: k.next ?? [], half, max: 0, tower: null, camp: null, cool: 0, fired: 9, hurt: 9, bashed: null, out: 0, outTo: 0, post: null, posted: -1, looked: -1, guard: 0 }
      b.buildings.push(n)
      b.map.ground.addBox({ id: n.id, x: n.x, z: n.z, hx: half, hz: half })
      b.retune(n)
      n.hp = Math.min(n.max, k.hp)
      b.seq = Math.max(b.seq, n.id + 1)
    }
    for (const [id, x, z, c, s, grade, hp, max] of o.walls) { b.walls.push({ id, x, z, c, s, grade, hp, max, hurt: 9, push: 1 }); b.seq = Math.max(b.seq, id + 1) }
    for (const [kind, x, z] of o.mines) b.mines.push({ id: b.seq++, kind, x, z, arm: 0, fuse: -1 })
    for (const [x, z, room, whole] of o.pits ?? []) b.pits.push({ id: b.seq++, x, z, room, whole, open: 0, laid: b.clock })
    for (const { kind, hp, away, wait, manual } of o.aces ?? []) {
      const a = b.ace(kind)
      Object.assign(a, { hired: true, manual: !!manual, away })
      if (hp <= 0 || !b.tent) continue
      b.callAce(a)
      a.wait = wait
      if (a.i >= 0) b.crowd.hp[a.i] = hp
    }
    b.rebuildWalls()
    b.refreshWays()
    b.hero.max = HERO.hp * (1 + .4 * (o.studies['hero-life'] ?? 0))
    if (o.hero[1] > 0 && b.hero.i >= 0) { b.crowd.remove(b.hero.i); b.hero.i = -1; b.hero.away = o.hero[1] }
    else if (b.hero.i >= 0) { b.crowd.maxHp[b.hero.i] = b.hero.max; b.crowd.hp[b.hero.i] = Math.max(1, o.hero[0]) }
    b.fx.length = 0
    return b
  }

  /** Three stars for a crystal without a crack, and one less for each. */
  get stars() { return this.phase === 'won' ? 3 - this.core.cracks : 0 }
  /** Everything that still has to come, by kind. */
  coming(wave = this.wave): { kind: FoeKind; count: number; cover?: CoverKind; vehicle?: string }[] {
    const out = new Map<string, { kind: FoeKind; count: number }>()
    for (const g of waveAt(this.level, wave)) {
      const kinds: [FoeKind, number][] = [[g.kind, g.count]]
      if (g.vehicle) kinds.push([g.vehicle, 1])
      for (const [kind, count] of kinds) { const e = out.get(kind); if (e) e.count += count; else out.set(kind, { kind, count }) }
    }
    return [...out.values()].sort((a, b) => worth(UNITS[b.kind]) - worth(UNITS[a.kind]))
  }
}

const def = (q: Squad) => (q.vehicle >= 0 ? { breaker: true } : q.def)
/** Files and ranks of a parade with room to spare. */
const parade = (def: UnitDef): [number, number] => def.big ? (def.air ? [3, 2] : [2, 3]) : def.air ? [4, 3] : def.r > .5 ? [5, 4] : [10, 5]
function planSkills(b: Building): { name: Text }[] {
  const plan = isTower(b.kind) || isCamp(b.kind) ? planOf(b.kind) as unknown as { callings: { skills: { name: Text }[] }[] } : null
  return plan ? plan.callings[b.spec - 1].skills : []
}
function boxTouchesWall(x: number, z: number, half: number, w: WallPiece) {
  const p = { id: 0, x: w.x, z: w.z, c: w.c, s: w.s, half: 1, thick: .55 }
  for (let j = -half; j <= half; j += .5) for (let i = -half; i <= half; i += .5) if (plankDistance(p, x + i, z + j) < 0) return true
  return false
}
