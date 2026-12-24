import { mobilize } from './reserves'
import { bound } from './maneuvers'
// The battle itself: a fixed-step, seeded simulation with no drawing and no DOM, so the screen,
// the opponent and the level checks all run the same rules.
import { AIDS, aidById, baseMods, BASTION, BASTIONS, BASTION_WEAPON, buildById, coreForLevel, CORE_COST, CORE_HP, CORE_INCOME, LEVEL_HP, LEVEL_OUTPUT, MAX_CORE, MAX_LEVEL, RELIEF,
  researchById, resortById, SHRINKING, skillById, UNITS, unitIndex, upgradeCost, WRATH } from './content'
import { countQueues, openingAt, orders, outside, stations } from './crossings'
import { bridgeStation, clearRoute, corridor, drillFor, mounted, station, type Company } from './formations'
import { buildField, distanceToSegment, H, W, type Field, type WallPiece } from './maps'
import { artById, artCost, artSeconds, forge, noPerk, pathsOf, PERK, perkOf } from './paths'
import type { BattleConfig, BuildDef, Mods, PathDef, Perk, ResearchDef, Side, SideSetup, Weapon } from './types'

export const STEP = 1 / 15
// The shoulder reaches its forward extreme at .51 turns. Different files strike on different beats.
export const meleePhase = (time:number, i:number, heavy:boolean) => time * (heavy ? 15/8 : 15/10) + i*.63
export const arrowTicks = (dx:number,dz:number) => Math.max(2,Math.round((.12 + Math.hypot(dx,dz)*.016)/STEP))
interface Arrow {
  at:number; from:number; generation:number; foe:number; targetGen:number
  structure?:Struct; damage:number
}
export const SIDE_CAP = 1500
const CAPACITY = SIDE_CAP * 2 + 400
/** The decisive phase amplifies damage from actual hits, then both cores eventually burn. */
export const DECISIVE = 300, BURNING = 540
/** A paid camp order. Its road needs a live scouting party to direct building fire. */
export const SIEGE = { after: 165, price: 140, prepare: 10, duration: 34, cooldown: 70, scouts: 6, repairDelay: 5 } as const
/** A single wave of reinforcements when two established armies meet. */
export const MOBILIZE = { after: 150, each: 180, total: 540, duration: 18, rate: 2.25 } as const
/** Additional yards share the first convoy's draught animals until the roads open. */
export const CONVOY = { rate: .25, expand: 90, full: 120 } as const
/** With no other crossing to turn, scouts can direct the heavy batteries onto a camp. */
export const BREACH = { after: 230, multiplier: 1.75, rate: 2 } as const
export interface Siege {
  camp: number; lane: number; starts: number; until: number; ready: number
  target: number; spotted: boolean; broken: boolean
}
const CELL = 2.5, GW = Math.ceil(W / CELL), GH = Math.ceil(H / CELL)
/** An idle building falls apart in about this many seconds without repairs. */
const WEAR_SECONDS = 185
const REPAIR_SHARE = .42, AUTO_MARKUP = 1.25, AUTO_RATE = .07, HAND_REPAIR = .4
export const HAND_REPAIR_DELAY = 3
/** Below this durability a building slows down. */
export const SOUND = .7
/** Tuned so crowds melt within seconds of meeting. */
const PACE = 1.2
/** Within this many metres of the own edge troops take less damage, so a losing side can rally. */
export const HOME = 27, HOME_GUARD = .74
/** An army below this share of all troops gets help from its core, once the enemy is a real force. */
export const RELIEF_SHARE = .1
const RELIEF_FOES = 7, RELIEF_EVERY = 6
/** Help from the core and the last muster draw their soldiers from the camps that still stand: this many send everybody,
 *  each of them an equal part. Whoever builds no camp has nobody to call, so defences alone cannot live off free troops. */
export const MUSTER_CAMPS = 3
/** A core that sends no help fights for itself instead: harder blows, further out, and it takes less damage. */
export const STAND = { power: 2.4, pace: .6, reach: 17, hurt: .45 } as const
/** What is meant for a crisis has to charge first, which takes `after` seconds: help from the core, its stand and the last
 *  resorts.
 *  Last resorts also need fewer than this share of all troops to be left. They stay open a little longer, so a button
 *  does not vanish under the finger. */
export const PERIL = { after: 180, share: .2, foes: 10, linger: 6 } as const
/** Seconds a soldier flies after a charge, and how long nobody can throw it again. */
export const FLING = .36
const STEADY = 1.4
/** The towers that research puts beside buildings. */
export const TOWER = { damage: 30, radius: 1.3, every: 1.1, reach: 8.5 } as const

export type StructKind = 'core' | 'wall' | 'gate' | 'bastion' | 'camp' | 'battery' | 'support'
/** Something a building works on: research in a hall, a skill in a level 5 building. Paid for when it was ordered. */
export interface Project { id: string; left: number; total: number; price: number }
export interface Struct {
  id: number; side: Side; kind: StructKind; def?: BuildDef; level: number
  hp: number; max: number; x: number; y: number; r: number; alive: boolean
  slot: number; wall?: WallPiece
  /** What it shoots with when that is not simply the weapon of its kind: towers of the core and level 5 buildings. */
  arms?: Weapon
  /** The direction taken at level 5, and the rank of each skill learned since. */
  path?: PathDef; ranks: Record<string, number>
  /** Which record in `broods` its soldiers carry, 0 for plain ones; share of the next soldier that comes along. */
  brood: number; escort: number
  /** Works more slowly until this moment, and by how much. */
  snagUntil: number; snagBy: number
  /** Progress towards the next squad or shot, in seconds. */
  clock: number
  /** Repairs itself while the side pays for it. */
  auto: boolean
  mending: boolean
  hurtAt: number; mendedAt: number; jamUntil: number; bornAt: number
  /** Road its troops take, -1 for the nearest one. */
  lane: number
  fixedRoad?:boolean
  duty?:Company['duty']
  /** The first one is under way, the others wait their turn. */
  queue: Project[]
  invested: number
  /** Part of a soldier saved up for the next squad. */
  carry: number
  /** Time until its tower shoots again. */
  watch: number
}
export interface Slot { side: Side; index: number; x: number; y: number; struct: Struct | null; ruin: boolean }
/** A place beside the core where one of its own towers rises. */
export interface Post { x: number; y: number; struct: Struct | null; readyAt: number }
export interface SkillState { id: string; readyAt: number }
export interface SideState {
  side: Side; gold: number; eco: number; core: Struct; mods: Mods
  points: number; pointsTotal: number
  auto: boolean
  done: Set<string>; built: Set<string>; skills: SkillState[]
  aidReady: Record<string, number>
  hasteUntil: number; hasteBy: number; rageUntil: number; rageBy: number; rushBy: number
  guardUntil: number; safeUntil: number; jamUntil: number; starveUntil: number
  /** The core sends troops when the army is nearly gone; switched off, it makes a stand of its own. The choice can be
   *  made at any time, but both have to charge first, see `PERIL.after`. */
  relief: boolean
  /** No further help before this moment. */
  reliefAt: number
  /** Buildings have a tower of their own. */
  towers: boolean
  posts: Post[]
  /** Last resorts can be used until this moment. */
  perilUntil: number
  resortReady: Record<string, number>
  builds: readonly string[] | null; aids: readonly string[]
  count: number; power: number
  siege?: Siege
  stats: { made: number; lost: number; razed: number; ruined: number; earned: number; spent: number; aids: number; skills: number }
}
export interface Strike { look: Weapon['look']; side: Side; x0: number; y0: number; x: number; y: number; from: number; launched: number; lands: number
  damage: number; raze: number; radius: number; target: Struct | null; weapon?: Weapon; sweep?: boolean }
interface Zone { x: number; y: number; r: number; side: Side; dps: number; until: number }
export type FxKind = 'die' | 'blast' | 'shot' | 'launch' | 'impact' | 'raze' | 'build' | 'upgrade' | 'mend' | 'cast' | 'aid' | 'meteor' | 'zone'
  | 'gold' | 'research' | 'turret' | 'tower' | 'relief' | 'gift' | 'squad' | 'moon' | 'heal' | 'ruin' | 'slam' | 'bastion' | 'resort'
  | 'art' | 'twin' | 'arc' | 'screen' | 'raise' | 'rise' | 'gust' | 'rain'
export interface Fx { k: FxKind; x: number; y: number; side: number; a: number; b: number; id: string; n: number }

export type Refusal = 'path' | 'over' | 'gold' | 'locked' | 'core' | 'after' | 'limit' | 'taken' | 'max' | 'busy' | 'cooling' | 'points' | 'done' | 'whole' | 'calm' | 'spent' | 'camps' | 'unknown'
export type Outcome = null | Refusal

/** What was paid for work that has not begun. */
export const waiting = (s: Struct) => s.queue.slice(1).reduce((sum, p) => sum + p.price, 0)
/** Towers stand on the side the enemy comes from. */
export const towerX = (s: { x: number; side: number }) => s.x + (s.side ? -2.3 : 2.3)

export class Battle {
  readonly field: Field
  readonly config: BattleConfig
  private dice: number
  random() {
    const a = this.dice = (this.dice + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  time = 0
  ticks = 0
  winner: Side | null = null
  structs: Struct[] = []
  slots: [Slot[], Slot[]] = [[], []]
  sides: [SideState, SideState]
  strikes: Strike[] = []
  zones: Zone[] = []
  /** Things worth drawing since the last look. Off for headless runs. */
  fx: Fx[] = []
  drawing = false
  front = W / 2
  // ---- troops, one entry per body
  top = 0
  readonly x = new Float32Array(CAPACITY); readonly y = new Float32Array(CAPACITY)
  readonly px = new Float32Array(CAPACITY); readonly py = new Float32Array(CAPACITY)
  readonly hp = new Float32Array(CAPACITY); readonly max = new Float32Array(CAPACITY)
  readonly type = new Uint8Array(CAPACITY); readonly side = new Uint8Array(CAPACITY)
  readonly alive = new Uint8Array(CAPACITY); readonly gen = new Uint16Array(CAPACITY)
  readonly heading = new Float32Array(CAPACITY); readonly fighting = new Uint8Array(CAPACITY)
  /** Normalized run-up for riders and advancing shield lines. */
  readonly regroup = new Uint8Array(CAPACITY)
  readonly impact = new Float32Array(CAPACITY)
  readonly charges = new Uint16Array(CAPACITY)
  private readonly lastRound = new Uint16Array(CAPACITY)
  private readonly runUp = new Float32Array(CAPACITY)
  readonly rushing = new Float32Array(CAPACITY)
  readonly flank = new Int8Array(CAPACITY)
  private readonly volley = new Uint8Array(CAPACITY)
  readonly file = new Float32Array(CAPACITY)
  // Store narrow-deck slots once per recruit; no per-step member searches.
  private readonly deckFile = new Float64Array(CAPACITY)
  private readonly deckDepth = new Float64Array(CAPACITY)
  readonly depth = new Float32Array(CAPACITY)
  readonly slow = new Float32Array(CAPACITY); readonly drum = new Float32Array(CAPACITY)
  private readonly slowBy = new Float32Array(CAPACITY)
  /** Level of the camp a soldier comes from, and whether its first blow is still to come. */
  readonly rank = new Uint8Array(CAPACITY); readonly primed = new Uint8Array(CAPACITY)
  /** In the air until this moment, and how fast it is thrown. */
  readonly flung = new Float32Array(CAPACITY)
  private readonly throwX = new Float32Array(CAPACITY); private readonly throwY = new Float32Array(CAPACITY)
  private readonly target = new Int32Array(CAPACITY); private readonly tgen = new Uint16Array(CAPACITY)
  private readonly mark = new Int32Array(CAPACITY)
  private readonly lane = new Uint8Array(CAPACITY); private readonly stage = new Uint8Array(CAPACITY)
  private readonly arrows: Arrow[] = []
  private readonly commit = new Float32Array(CAPACITY)
  // ---- what the directions of level 5 do to a soldier
  /** Which direction trained it, as a place in `broods` and `kin`. */
  readonly brood = new Uint16Array(CAPACITY)
  /** On fire, marked and sheltered until, and how strongly. */
  readonly burning = new Float32Array(CAPACITY); private readonly burnBy = new Float32Array(CAPACITY)
  readonly marked = new Float32Array(CAPACITY); private readonly markBy = new Float32Array(CAPACITY)
  readonly sheltered = new Float32Array(CAPACITY); private readonly shelterBy = new Float32Array(CAPACITY)
  private readonly drumBy = new Float32Array(CAPACITY); private readonly driveBy = new Float32Array(CAPACITY)
  /** Has already got up once; when it can charge again. */
  private readonly risen = new Uint8Array(CAPACITY); private readonly readyAt = new Float32Array(CAPACITY)
  private readonly broods: Perk[] = [noPerk()]
  readonly kin: (PathDef | null)[] = [null]
  private free: number[] = []
  // ---- lookups
  private drilled=false
  private reservesDispatched=false
  private readonly heads = [new Int32Array(GW * GH), new Int32Array(GW * GH)] as const
  readonly crowd = [new Float32Array(GW * GH), new Float32Array(GW * GH)] as const
  private readonly next = new Int32Array(CAPACITY)
  private readonly fine = new Int32Array(W * H); private readonly fineNext = new Int32Array(CAPACITY)
  private readonly stop = [new Uint8Array(W * H), new Uint8Array(W * H)] as const
  private readonly wallAt = new Int32Array(W * H).fill(-1)
  /** Per side and road: one flow of directions per stage, the last one leading to the enemy core. */
  private flows: Float32Array[][][] = [[], []]
  private readonly roads: [number, number][][][] = [[], []]
  private turrets = [0, 0]
  private guard = HOME_GUARD
  mobilizedUntil = 0
  get mobilizing() { return this.time < this.mobilizedUntil }
  private nextId = 1
  private readonly speedMod: number; private readonly wearMod: number; private readonly incomeMod: number; private readonly bountyMod: number
  private readonly rangeMod: number; private readonly dragonMod: number

  constructor(config: BattleConfig, seed: number) {
    this.config = config
    this.dice = seed >>> 0
    const { twist } = config
    this.speedMod = twist === 'frost' ? .88 : 1
    this.wearMod = twist === 'frost' ? 1.5 : 1
    this.incomeMod = twist === 'harvest' ? 1.4 : twist === 'famine' ? .7 : 1
    this.bountyMod = twist === 'famine' ? 1.8 : 1
    this.rangeMod = twist === 'gale' ? .75 : 1
    this.dragonMod = twist === 'gale' ? 1.4 : 1
    this.field = buildField(config.map, config.mirror, [config.sides[0].slots, config.sides[1].slots])
    this.crossings=stations(this.field)
    this.sides = [this.enlist(0, config.sides[0]), this.enlist(1, config.sides[1])]
    this.raiseWalls(twist === 'breach')
    for (const side of [0, 1] as const) {
      // Roads as each side walks them.
      this.roads[side] = this.field.lanes.map(lane => {
        const way = lane.way.map(p => [p[0], p[1]] as [number, number])
        return side === 0 ? way : way.reverse()
      })
      for (const [i, item] of (config.sides[side].prebuilt ?? []).entries()) this.place(side, item.build, item.slot ?? i, item.level ?? 1)
      this.sides[side].posts = this.posts(side)
      this.garrison(this.sides[side])
    }
    this.survey()
  }

  /** One structured clone preserves shared targets, slots, posts, typed arrays, sets and spent (Infinity)
   * cooldowns. Rebuild terrain and routing. Keep last tick's spatial index for orders before the next step. */
  checkpoint() {
    const { field, flows, roads, stop, wallAt, fx, drawing, ...state } = this
    return structuredClone({ version: 3 as const, state })
  }
  static resume(save: ReturnType<Battle['checkpoint']>) {
    if (save?.version !== 3 || !Number.isInteger(save.state?.ticks)) throw new Error('Unsupported battle save')
    const battle = new Battle(save.state.config, 0)
    Object.assign(battle, structuredClone(save.state))
    // Limits and AI comparisons depend on the canonical definition objects.
    for (const s of battle.structs) if (s.def) {
      s.def = buildById.get(s.def.id)
      if (!s.def) throw new Error('Unknown building in save')
    }
    battle.survey()
    return battle
  }

  private enlist(side: Side, setup: SideSetup): SideState {
    const [x, y] = this.field.cores[side], level = setup.core ?? 1
    const core = this.addStruct({ side, kind: 'core', x, y, r: 3.4, hp: CORE_HP[level - 1], level })
    this.slots[side] = this.field.slots[side].map((p, index) => ({ side, index, x: p[0], y: p[1], struct: null, ruin: false }))
    return { side, gold: setup.gold, eco: setup.eco, core, mods: baseMods(), points: setup.points, pointsTotal: setup.points, auto: true,
      done: new Set(), built: new Set(), skills: [], aidReady: {}, hasteUntil: -1, hasteBy: 0, rageUntil: -1, rageBy: 0, rushBy: 0, guardUntil: -1, safeUntil: -1,
      jamUntil: -1, starveUntil: -1, relief: true, reliefAt: 0, towers: false, posts: [], perilUntil: -1, resortReady: {}, builds: setup.builds ?? null, aids: setup.aids ?? AIDS.filter(a => a.side === side).map(a => a.id),
      count: 0, power: 0, stats: { made: 0, lost: 0, razed: 0, ruined: 0, earned: 0, spent: 0, aids: 0, skills: 0 } }
  }
  private addStruct(part: Pick<Struct, 'side' | 'kind' | 'x' | 'y' | 'r' | 'hp'> & Partial<Struct>): Struct {
    const struct: Struct = { level: 1, slot: -1, clock: 0, auto: true, mending: false, hurtAt: -99, mendedAt: -99, jamUntil: -1, bornAt: this.time, lane: -1,
      invested: 0, carry: 0, watch: 0, ranks: {}, brood: 0, escort: 0, snagUntil: -1, snagBy: 0, queue: [], alive: true, max: part.hp, ...part, id: this.nextId++ }
    this.structs.push(struct)
    return struct
  }
  private raiseWalls(broken: boolean) {
    const { walls } = this.field
    const middle = walls.filter(w => w.kind === 'wall' && w.line === 0)
    // A breached wall lost the piece next to its first gate long ago.
    const gate = walls.findIndex(w => w.kind === 'gate')
    const lost = broken && gate >= 0 ? walls[gate + 1] ?? middle[0] : undefined
    for (const piece of walls) {
      if (piece === lost) continue
      const hp = (piece.kind === 'gate' ? 5200 : 8000) * (broken ? .6 : 1)
      const struct = this.addStruct({ side: 1, kind: piece.kind, x: piece.x, y: piece.y, r: 1.6, hp, wall: piece })
      const a = [piece.ax, piece.ay] as const, b = [piece.bx, piece.by] as const
      for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - 1)); y <= Math.min(H - 1, Math.max(a[1], b[1]) + 1); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - 2)); x <= Math.min(W - 1, Math.max(a[0], b[0]) + 2); x++) {
          if (distanceToSegment(x + .5, y + .5, a, b) < .95 && this.wallAt[y * W + x] < 0) this.wallAt[y * W + x] = struct.id
        }
      }
    }
  }
  structById(id: number) { return this.structs.find(s => s.id === id) }

  // ---- finding the way -----------------------------------------------------------------
  private survey() {
    const byId = new Map(this.structs.map(s => [s.id, s]))
    for (let i = 0; i < W * H; i++) {
      const wall = this.wallAt[i] >= 0 ? byId.get(this.wallAt[i]) : undefined
      const standing = wall?.alive ? wall : undefined
      this.stop[0][i] = this.field.rock[i] || standing ? 1 : 0
      this.stop[1][i] = this.field.rock[i] || standing?.kind === 'wall' ? 1 : 0
    }
    for (const side of [0, 1] as const) {
      const cost = new Float32Array(W * H)
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, wall = this.wallAt[i] >= 0 ? byId.get(this.wallAt[i]) : undefined
        let c = this.field.rock[i] ? Infinity : 1
        if (wall?.alive) c = side === 0 ? (wall.kind === 'gate' ? 5 : 26) : wall.kind === 'gate' ? 1 : Infinity
        // Keep a little clear of rocks and building sites.
        if (c === 1 && (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || this.field.rock[i - 1] || this.field.rock[i + 1] || this.field.rock[i - W] || this.field.rock[i + W])) c = 1.6
        cost[i] = c
      }
      for (const slot of [...this.field.slots[0], ...this.field.slots[1]]) {
        for (let y = Math.max(0, Math.floor(slot[1] - 2)); y <= Math.min(H - 1, slot[1] + 2); y++) {
          for (let x = Math.max(0, Math.floor(slot[0] - 2)); x <= Math.min(W - 1, slot[0] + 2); x++) cost[y * W + x] += 2.5
        }
      }
      const enemy = this.field.cores[1 - side]
      const last = this.flowTo(cost, enemy[0], enemy[1])
      this.flows[side] = this.roads[side].map(way => [...way.map(p => this.flowTo(cost, p[0], p[1])), last])
    }
  }
  /** Shortest ways to one spot, stored as a direction per cell that looks a few steps ahead. */
  private flowTo(cost: Float32Array, gx: number, gy: number): Float32Array {
    const dist = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1)
    const start = Math.min(H - 1, Math.floor(gy)) * W + Math.min(W - 1, Math.floor(gx))
    dist[start] = 0
    // Costs are small, so a ring of buckets keeps the search linear.
    const buckets: number[][] = [[start]]
    for (let b = 0; b < buckets.length; b++) {
      const list = buckets[b]
      if (!list) continue
      for (let k = 0; k < list.length; k++) {
        const i = list[k]
        if (Math.floor(dist[i] * 2) !== b) continue
        const x = i % W, y = (i - x) / W
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy
          if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= W || ny >= H) continue
          const j = ny * W + nx
          if (!Number.isFinite(cost[j])) continue
          if (dx && dy && (!Number.isFinite(cost[y * W + nx]) || !Number.isFinite(cost[ny * W + x]))) continue
          const d = dist[i] + (dx && dy ? 1.4142 : 1) * cost[j]
          if (d >= dist[j] - 1e-4) continue
          dist[j] = d; from[j] = i
          const slot = Math.floor(d * 2)
          ;(buckets[slot] ??= []).push(j)
        }
      }
    }
    const flow = new Float32Array(W * H * 2)
    for (let i = 0; i < W * H; i++) {
      let j = i
      for (let k = 0; k < 4 && from[j] >= 0; k++) {
        // Never look past the point where the way turns through a wall or around a rock.
        if (k > 0 && cost[from[j]] > 1.7) break
        j = from[j]
      }
      if (j === i) j = from[i] >= 0 ? from[i] : i
      const x = i % W, y = (i - x) / W, dx = j % W - x, dy = Math.floor(j / W) - y, d = Math.hypot(dx, dy) || 1
      flow[i * 2] = dx / d; flow[i * 2 + 1] = dy / d
    }
    return flow
  }
  passable(side: number, x: number, y: number) {
    return x >= 0 && y >= 0 && x < W && y < H && !this.stop[side][Math.floor(y) * W + Math.floor(x)]
  }

  // ---- troops --------------------------------------------------------------------------
  spawn(typeId: string, side: Side, x: number, y: number, lane = -1, rank = 1, brood = 0): number {
    const type = unitIndex.get(typeId)!, def = UNITS[type]
    const i = this.free.pop() ?? (this.top < CAPACITY ? this.top++ : -1)
    if (i < 0) return -1
    x = Math.max(.6, Math.min(W - .6, x)); y = Math.max(.6, Math.min(H - .6, y))
    this.x[i] = this.px[i] = x; this.y[i] = this.py[i] = y
    this.max[i] = this.hp[i] = def.hp * this.sides[side].mods.hp * (1 + this.broods[brood].hp)
    this.brood[i] = brood; this.burning[i] = this.marked[i] = this.sheltered[i] = -9; this.risen[i] = 0; this.readyAt[i] = 0
    this.type[i] = type; this.side[i] = side; this.alive[i] = 1; this.gen[i]++
    this.heading[i] = side ? Math.PI : 0
    this.fighting[i] = 0; this.slow[i] = 0; this.drum[i] = 0; this.target[i] = -1; this.mark[i] = -1; this.commit[i] = 0
    this.rank[i] = rank; this.primed[i] = def.charge && rank >= def.charge.level ? 1 : 0; this.flung[i] = -9
    this.lastRound[i]=this.charges[i]=this.impact[i]=this.regroup[i]=this.runUp[i]=0
    this.stalled[i]=this.evade[i]=0;this.advance[i]=0;this.company[i]=null;this.momentum[i]=this.yieldTime[i]=0
    this.rushing[i]=this.flank[i]=this.file[i]=this.depth[i]=0
    this.volley[i]=(i*7+this.gen[i]*3)%10
    const roads = this.roads[side]
    let road = lane
    if (road < 0 || road >= roads.length) {
      road = 0
      let best = Infinity
      for (let l = 0; l < roads.length; l++) {
        const d = this.approachCost(side,l,x,y)
        if (d < best) { best = d; road = l }
      }
    }
    this.lane[i] = road
    let stage = 0
    while (stage < roads[road].length && (side ? roads[road][stage][0] > x : roads[road][stage][0] < x)) stage++
    this.stage[i] = stage
    this.sides[side].count++
    this.sides[side].power += def.bounty
    return i
  }
  private readonly company: (Company | null)[] = Array(CAPACITY).fill(null)
  private sequence=0
  private readonly crossings:ReturnType<typeof stations>
  private readonly traffic=[new Uint16Array(8),new Uint16Array(8)]
  private readonly advance=new Float32Array(CAPACITY)
  private readonly momentum = new Uint8Array(CAPACITY)
  private readonly tight=new Uint8Array(CAPACITY)
  private readonly stalled = new Uint8Array(CAPACITY)
  private readonly evade = new Int8Array(CAPACITY)
  private readonly yieldTime = new Uint8Array(CAPACITY)
  private readonly waves = [new Uint16Array(8),new Uint16Array(8)]
  formationOf(i:number) { return this.company[i] as Readonly<Company> | null }

  private approachCost(side:Side,lane:number,x:number,y:number) {
    const way=this.roads[side][lane]
    const point=way.find(q=>side?q[0]<x:q[0]>x)??way[way.length-1]
    // The nearest gate alone cannot distinguish two spans behind it.
    const fork=this.config.pairedFronts && side && this.roads[side].some(other=>
      other!==way && other[0][1]===point[1] && other[0][0]===point[0])
    return Math.hypot(point[0]-x,point[1]-y)+(fork ? .65*Math.abs(way[way.length-1][1]-y):0)
  }

  /** A batch has one road, a shared pace and an individual place for every
   * soldier. Anchors are reconstructed from survivors, never a ghost leader. */
  deploy(type:string,side:Side,x:number,y:number,count:number,road=-1,level=1,brood=0,wing=0,reflect=1) {
    const unit=UNITS[unitIndex.get(type)!], drill=drillFor(unit), automatic=road<0 && unit.armor!=='air'
    const dir=side?-1:1
    // Send whole reinforcements to a quieter crossing before the road forks.
    // Explicit player orders and assaults retain their assigned route.
    if(road<0 && this.roads[side].length>1) {
      let cost=Infinity
      for(const lane of this.roads[side].keys()) {
        const distance=this.approachCost(side,lane,x,y)
        const weight=this.traffic[side][lane]*(mounted(unit)?.27:.18)
        if(distance+weight<cost) {road=lane;cost=distance+weight}
      }
    }
    let c: Company | undefined
    for(let n=0;n<count;n++){
      const {file:offset,depth}=station(drill,n,count,unit.r)
      const file=reflect*offset
      let u=x-dir*depth,v=y+file
      if(unit.armor!=='air'&&!this.passable(side,u,v)) {
        const ox=u, oy=v
        // Search around the actual file, so a cliff does not collapse an
        // entire rank onto one fallback point.
        outer:for(let d=.45;d<=7;d+=.45)for(let a=0;a<12;a++) {
          const xx=ox-dir*d*Math.cos(a*Math.PI/6), yy=oy+d*Math.sin(a*Math.PI/6)
          if(!this.passable(side,xx,yy)||c?.members.some(j=>(this.x[j]-xx)**2+(this.y[j]-yy)**2<.8))continue
          u=xx;v=yy;break outer
        }
      }
      const i=this.spawn(type,side,u,v,c?.road??road,level,brood)
      if(i<0)break
      if(!c){
        const lane=this.lane[i], wave=this.waves[side][lane]++
        const edge=wing || ((wave+lane+side)%2?1:-1)
        c={id:++this.sequence,parity:wave%2,drill,road:lane,side,wing:edge,members:[],index:-1,x,y,dx:dir,dy:0,spread:1,
          automatic,pace:1,detour:false,turnX:0,turnY:0,lockUntil:0,
          firstHit:0,rallyX:0,rallyY:0,rounds:0,formed:0,
          offset:wing?0:drill==='wedge'?edge*2.9:drill==='column'?0:((wave%5)-2)*1.55,
          maneuver:0,end:0,arcX:0,arcY:0,preyX:0,preyY:0,contact:0,nextScout:0}
      }
      this.company[i]=c
      this.file[i]=file
      this.depth[i]=depth
      this.volley[i]=(c.id*3+Math.round(Math.abs(file)*.47))%10
      c.members.push(i)
    }
    if(c && this.config.pairedFronts && drill!=='column' && this.field.bridges.some(p=>p.width<5)){
      for(let k=0;k<c.members.length;k++){
        const i=c.members[k],slot=bridgeStation(drill,k,c.members.length)
        this.deckFile[i]=reflect*slot.file
        this.deckDepth[i]=slot.depth
      }
    }
    return c
  }

  /** Pick an outside shoulder of the enemy screen. Riders may pass the
   * screen but cannot make a flank through closed gates or across water. */
  private scout(c:Company) {
    const {x,y,side}=c,dir=side?-1:1
    const head=this.heads[1-side]
    let gap=14, rear=0, rearY=0, lineY=0, target=-1
    const x0=Math.max(0,Math.floor((x-(side?15:0))/CELL)), x1=Math.min(GW-1,Math.floor((x+(side?0:15))/CELL))
    for(let cy=Math.max(0,Math.floor((y-7)/CELL));cy<=Math.min(GH-1,Math.floor((y+7)/CELL));cy++)
      for(let cx=x0;cx<=x1;cx++)for(let j=head[cy*GW+cx];j>=0;j=this.next[j]) {
        if(!this.alive[j])continue
        const lead=(this.x[j]-x)*dir,lateral=Math.abs(this.y[j]-y),unit=UNITS[this.type[j]]
        if(lead<0||lead>14||lateral>6.8||unit.armor==='air')continue
        if(lead+lateral*.24<gap){gap=lead+lateral*.24;target=j;lineY=this.y[j]}
        if(unit.range>3 && lead>rear){rear=lead;rearY=this.y[j]}
      }
    if(target<0)return
    c.contact=this.ticks+9
    if(c.drill!=='wedge'||gap<2.2||c.maneuver!==0)return
    const screen=this.x[target]
    const rearX=x+dir*Math.min(13,Math.max((screen-x)*dir+2.6,rear))
    const center=rear?rearY:lineY
    const hunt=this.drilled && rear>0
    // A wide arc may be impossible on a bridge. In that case use an edge
    // file, then open out on the far bank and cut in behind the front.
    const bank=corridor(this.field,screen,lineY)
    const stop=this.stop[side]
    // Anchor a crossing to the deck centre, not the nearest edge guard.
    // Otherwise both wings aim off the bridge and swap sides mid-charge.
    const bridge=this.field.bridges.find(b=>Math.abs(b.at[1]-y)<6 &&
      Math.abs(b.at[0]-x)<b.length*.5+6 && (b.at[0]-x)*dir>-b.length*.5)
    const flank=bridge?bridge.at[1]:center
    // On the far bank, sweep round the cheaper shoulder and aim at a real
    // archer file. Stay inside the deck until the whole turn is on dry land.
    let light=c.wing
    if(hunt&&!bridge){
      const col=Math.floor(screen/CELL)
      const cost=(wing:number)=>{
        const row=Math.floor((lineY+wing*4.3)/CELL)
        if(row<0||row>=GH)return 100
        const cell=row*GW+col
        return this.crowd[1-side][cell]+.5*this.crowd[side][cell]+Math.abs(lineY+wing*4.3-y)*.19
      }
      if(cost(-light)+.45<cost(light))light=-light
    }
    for(const wing of [light,-light]) {
      const entryX=screen-dir*1.7
      const edgeY=bridge?flank+wing*(bridge.width*.5-.78):(center+lineY)*.5+wing*Math.min(4.65,bank*.9)
      const beyond=bridge&&(rearX-bridge.at[0])*dir>bridge.length*.5+1
      const prey=hunt&&(beyond||!bridge)?center:flank
      const arcY=flank+wing*Math.min(hunt?5.3:3.8,corridor(this.field,rearX,flank))
      if(!clearRoute(stop,x,y,entryX,edgeY)||!clearRoute(stop,entryX,edgeY,rearX,arcY)
        || !clearRoute(stop,rearX,arcY,rearX,prey))continue
      c.maneuver=1;c.wing=wing;c.arcX=entryX;c.arcY=edgeY
      c.preyX=rearX;c.preyY=prey;c.sweepY=arcY;c.end=this.ticks+(hunt?68:55)
      return
    }
  }

  /** Pull out to a real patch of open ground. Search both shoulders before
   * falling back along the road. Riders cannot reform in water or beyond walls. */
  private reformRiders(c:Company,count:number) {
    const {x,y,side}=c,dir=side?-1:1,stop=this.stop[side]
    if(c.maneuver!==4) {
      if(!c.firstHit || this.ticks<c.firstHit+26 || this.ticks<c.nextScout)return
      c.nextScout=this.ticks+7
      const opening=this.config.rightOfWay?openingAt(this.crossings,x,y):undefined
      c.shoulder=undefined
      const edge=opening?outside(opening):0
      const swingToEdge=opening?opening.y-y+edge*(opening.width*.5-1.05):0
      const swings=[c.wing*6.3,-c.wing*6.3,c.wing*3,-c.wing*3,0]
      if(opening)swings.unshift(swingToEdge,swingToEdge+edge*2.8)
      let best=Infinity
      for(const swing of swings) {
        const rx=x-dir*(swing?6.1:7.6), ry=y+swing
        const narrow=opening && Math.abs(rx-opening.x)<opening.half+2
        const span=narrow ? .74 : 1.3
        if(!clearRoute(stop,x,y,rx,ry)||!clearRoute(stop,rx,ry-span,rx,ry+span))continue
        const cell=Math.floor(ry/CELL)*GW+Math.floor(rx/CELL)
        const occupied=this.crowd[side][cell]*.56+this.crowd[1-side][cell]*1.5
        const score=occupied+(opening?Math.max(0,opening.width*.5-1-(ry-opening.y)*edge)*1.3:0)
        if(score>=best||occupied>5||this.structs.some(s=>!s.wall&&this.gap(s,rx,ry)<1.1))continue
        best=score;c.rallyX=rx;c.rallyY=ry
        if(opening)c.shoulder=(ry-opening.y)*edge>.5?edge:0
      }
      if(!Number.isFinite(best)){if(this.ticks-c.firstHit>80)c.firstHit=0;return}
      c.maneuver=4;c.end=this.ticks+52;c.formed=0;c.pace=1;c.detour=false
      for(const j of c.members)if(this.company[j]===c) {
        this.target[j]=this.mark[j]=-1;this.commit[j]=0;this.runUp[j]=this.momentum[j]=0
      }
      return
    }
    let together=0
    for(const j of c.members)if(this.company[j]===c && this.time>=this.flung[j]) {
      const dx=c.rallyX-dir*this.depth[j]*.66-this.x[j],dy=c.rallyY+this.file[j]*(c.shoulder ? .34 : .79)-this.y[j]
      if(dx*dx+dy*dy<3.6)together++
    }
    // Arm no one until a majority actually reach their rally files and turn.
    if(together>=Math.ceil(count*.6))c.formed++
    else c.formed=0
    if(c.formed>=4) {
      let best=Infinity,foe=-1
      const cx=Math.floor(c.rallyX/CELL),cy=Math.floor(c.rallyY/CELL)
      const head=this.heads[1-side]
      for(let v=Math.max(0,cy-5);v<=Math.min(GH-1,cy+5);v++)for(let u=Math.max(0,cx-6);u<=Math.min(GW-1,cx+6);u++)
        for(let j=head[v*GW+u];j>=0;j=this.next[j]){
          const dx=(this.x[j]-c.rallyX)*dir,dy=this.y[j]-c.rallyY,unit=UNITS[this.type[j]]
          if(dx<1.3||dx>13||unit.armor==='air')continue
          const distance=Math.hypot(dx,dy)
          if(distance<3.7 || distance>14)continue
          const score=Math.abs(distance-6.5)+.27*Math.abs(dy)+(unit.range>3?0:2.8)
          if(score<best && clearRoute(stop,c.rallyX,c.rallyY,this.x[j],this.y[j])){foe=j;best=score}
        }
      if(foe>=0) {
        c.preyX=this.x[foe];c.preyY=this.y[foe]
        c.rounds++;c.maneuver=5;c.firstHit=0;c.end=this.ticks+36
        c.wing=-c.wing
        return
      }
    }
    if(this.ticks>=c.end||c.formed>=4) {
      // If cut off, fight normally. An empty rally is never a free charge.
      c.maneuver=0;c.firstHit=0;c.nextScout=this.ticks+6
    }
  }

  /** Attach an existing infantry file to an exposed ram, briefly. A wagon
   * never stops on the deck, waits for a missing unit or turns a column back. */
  private escortRam(c:Company,i:number) {
    const x=this.x[i],y=this.y[i]
    c.easing=false
    const way=this.roads[0][c.road]
    if(x<way[0][0]-12 || x>way[way.length-1][0]+1 || this.fighting[i])return
    let screen=0,score=Infinity,guard:Company|undefined
    this.around(0,x,y,9,j=>{
      const dx=this.x[j]-x,dy=Math.abs(this.y[j]-y)
      const unit=UNITS[this.type[j]],file=this.company[j]
      if(unit.siege || unit.armor==='air' || dy>4.5)return
      if(dx>0 && dx<5 && dy<3.5)screen++
      if(!file || file.road!==c.road || file.drill!=='line' || file.maneuver || file.detour ||
         file.waiting || this.fighting[j] || dx>5 || (!file.duty && !file.automatic))return
      if(file.escort && file.escort.until>this.ticks && file.escort.ram!==i)return
      const d=Math.abs(dx-2)+dy
      if(d<score){guard=file;score=d}
    })
    if(!guard || screen>=4)return
    guard.escort={ram:i,gen:this.gen[i],until:this.ticks+15}
    if(screen<2 && !this.crossings.some(p=>Math.abs(x-p.x)<p.half+1.5 && p.routes[c.road]>=0)){
      c.easing=true
      c.pace=Math.min(c.pace,screen ? .85 : .54)
    }
  }

  private guide(c:Company) {
    if(c.passing)c.passing=false
    c.index=this.ticks
    const {side}=c, dir=side?-1:1
    let x=0,y=0,total=0,first=-1,active=0,engaged=0
    for(const i of c.members) {
      if(this.company[i]!==c||!this.alive[i]||this.time<this.flung[i])continue
      active++
      engaged+=this.fighting[i]
      const w=this.fighting[i]?.22:1
      let depth=this.depth[i],file=this.file[i]*c.spread
      if(c.fold){
        file+=(this.deckFile[i]-file)*c.fold
        depth+=(this.deckDepth[i]-depth)*c.fold
      }
      x+=(this.x[i]+dir*depth)*w
      y+=(this.y[i]-file)*w
      total+=w
      if(first<0||this.depth[i]<this.depth[first])first=i
    }
    if(total===0)return
    c.x=x=Math.max(.5,Math.min(W-.5,x/total))
    c.y=y=Math.max(.5,Math.min(H-.5,y/total))
    if(c.waiting){
      // Release early if the enemy breaks through into our reserve ranks.
      // A file displaced into the gate by reinforcements joins the front.
      // Reservists should never have orders to stand in the exit.
      const inWay=this.crossings.some(p=>{
        if(Math.abs(x-p.x)>=p.half+10 || Math.abs(y-p.y)>=p.width*.5+10)return false
        const approach=this.config.fieldReserves?1.55:2.9
        const shoulder=this.config.fieldReserves?1.8:2.9
        return c.members.some(i=>this.company[i]===c &&
          Math.abs(this.x[i]-p.x)<p.half+(p.gate?5.55:approach) &&
          Math.abs(this.y[i]-p.y)<p.width*.5+(p.gate?3.9:shoulder))
      })
      if(inWay || this.ticks>=c.release! || this.nearestFoe(first,8,false,1)>=0)c.waiting=false
      else return
    }
    if(c.drill==='wedge') {
      if(c.maneuver===5 && this.ticks>=c.end)c.maneuver=3
      if(c.firstHit || c.maneuver===4)this.reformRiders(c,active)
    }
    if(c.detour && (Math.abs(y-c.turnY)<2.3 || this.ticks>=c.lockUntil))c.detour=false
    if(this.ticks%9===1 && this.sides[side].count>65 && this.crossings.length) {
      const stage=orders(this.crossings,c,this,this.assault(side)?.lane===c.road)
      if(stage!==undefined) {
        for(const i of c.members) if(this.company[i]===c) {
          this.lane[i]=c.road;this.stage[i]=stage
        }
      }
    }else if(this.sides[side].count<=65)c.pace=1
    if(this.drilled && this.ticks%9===1)bound(c,this,this.crossings)
    // A file on overwatch looses from its current position while the other
    // closes the range. Switch roles every two volleys, not every render.
    if(this.drilled && c.drill==='volley'){
      if(engaged)c.contact=this.ticks+8
      if(c.contact>=this.ticks){
        c.cover=((Math.floor(this.ticks/20)+c.parity)&1)===0
        c.bound=!c.cover
      }
    }
    if(this.config.pursuit && !side && this.ticks%9===1 && c.duty==='breach' && UNITS[this.type[first]].siege){
      this.escortRam(c,first)
    }
    const road=c.road
    if(c.maneuver===1||c.maneuver===2){
      if(this.ticks>=c.end)c.maneuver=3
      else if(c.maneuver===1 && dir*(x-c.arcX)>-.65){
        c.maneuver=2;c.arcX=c.preyX;c.arcY=c.sweepY??c.preyY
      }else if(c.maneuver===2&&dir*(x-c.preyX)>-.6)c.maneuver=3
    }
    if(!c.detour && this.ticks>=c.nextScout && (c.drill==='line'||c.drill==='wedge') && !c.maneuver){
      c.nextScout=this.ticks+5
      this.scout(c)
    }
    const narrow=corridor(this.field,x,y),wheel=c.maneuver===1||c.maneuver===2
    c.spread+=(Math.min(1,narrow/(wheel?4.8:2.65))-c.spread)*.28
    if(this.config.pairedFronts && c.drill!=='column'){
      let fold=0
      if(!c.detour && !c.maneuver)for(const p of this.crossings){
        if(p.gate || p.width>=5 || p.routes[road]<0 || Math.abs(y-p.y)>9)continue
        const approach=(p.x-x)*dir
        // Finish the turn before the rails, unfold only when the back rank is clear.
        fold=Math.max(fold,Math.min(1,(p.half+8-approach)/6,(p.half+9+approach)/5))
      }
      if(fold || c.fold)c.fold=fold
    }
    const way=this.roads[side][road],stage=this.stage[first]
    const goal=way[stage]??this.field.cores[1-side]
    let tx=goal[0], ty=goal[1]+c.offset*Math.min(1,Math.max(0,(narrow-2.4)/3))
    if(this.sides[side].count>100 && !c.detour && c.maneuver===0)for(const opening of this.crossings) {
      if(opening.routes[road]<0 || Math.abs(x-opening.x)>opening.half+8 || Math.abs(y-opening.y)>9)continue
      if((opening.x-x)*dir< -opening.half-1)continue
      // Carry the file's lateral position through the opening. A common
      // central waypoint used to pull both outside ranks across the middle.
      const edge=Math.max(.6,opening.width*.5-1.05)
      const desired=(y-opening.y)*.8+c.offset*.19
      tx=opening.x+dir*(opening.half+2)
      ty=opening.y+Math.max(-edge,Math.min(edge,desired))
      break
    }
    if(c.escort){
      const {ram,gen,until}=c.escort
      if(until<=this.ticks || !this.alive[ram] || this.gen[ram]!==gen || x>this.x[ram]+4 || c.road!==this.lane[ram]){
        c.escort=undefined
      }else if(!engaged && !c.maneuver && !c.detour){
        // The escort can close from behind, but must not run right past the wagon.
        const gap=x-this.x[ram]
        if(gap>1.8 && !this.crossings.some(p=>p.routes[c.road]>=0 && Math.abs(p.x-x)<p.half+1)){
          c.pace=Math.min(c.pace,Math.max(.5,.89-(gap-1.8)*.3))
        }
        const target=this.y[ram]+(c.parity?1:-1)*1.05
        if(clearRoute(this.stop[side],x,y,this.x[ram]+3,target)){
          tx=this.x[ram]+3
          ty=target
        }
      }
    }
    if(c.maneuver===4){tx=c.rallyX;ty=c.rallyY}
    else if(c.maneuver===5){tx=c.preyX;ty=c.preyY}
    else if(c.detour){tx=c.turnX;ty=c.turnY}
    else if(wheel) {tx=c.arcX;ty=c.arcY}
    else if(c.maneuver===3 && this.ticks<c.end) {tx=c.preyX;ty=c.preyY}
    const dist=Math.hypot(tx-x,ty-y)||1
    c.dx=(tx-x)/dist;c.dy=(ty-y)/dist
    if(!wheel && c.maneuver<4 && ((!c.detour && dir*c.dx<.06)||!clearRoute(this.stop[side],x,y,x+c.dx*Math.min(5,dist),y+c.dy*Math.min(5,dist)))) {
      const f=this.flows[side][road][stage],cell=(Math.floor(y)*W+Math.floor(x))*2
      c.dx=f[cell];c.dy=f[cell+1]
    }
  }

  private slay(i: number, reward: boolean) {
    const side = this.side[i] as Side, def = UNITS[this.type[i]], own = this.sides[side]
    const bounty=this.company[i]?.prize??def.bounty
    this.company[i]=null;this.regroup[i]=this.rushing[i]=this.flank[i]=0
    this.alive[i] = 0; this.free.push(i)
    own.count--; own.power -= def.bounty; own.stats.lost++
    if (reward) this.earn((1 - side) as Side, bounty * this.bountyMod * this.sides[1 - side].mods.bounty)
    this.note('die', this.x[i], this.y[i], side, this.type[i], this.heading[i])
    const perk = this.broods[this.brood[i]], { blast, damage } = own.mods
    if (def.blast) {
      const r = def.blast[1] * (1 + perk.area)
      this.blast(this.x[i], this.y[i], r, def.blast[0] * blast * damage * (1 + perk.damage), side, .5 * (1 + perk.siege), perk.slow ? [perk.slow, PERK.chill] : undefined)
      if (perk.burn) this.ignite(this.x[i], this.y[i], r, side, perk.burn * own.mods.damage, PERK.ground)
    } else if (perk.blast) this.blast(this.x[i], this.y[i], PERK.blast, perk.blast * blast * damage, side, .5)
  }
  /** Sets a piece of ground on fire. Where it already burns the same way the fire only gets new fuel. */
  private ignite(x: number, y: number, r: number, side: Side, dps: number, seconds: number) {
    const same = this.zones.find(z => z.side === side && z.r === r && z.dps === dps && Math.hypot(z.x - x, z.y - y) < r * .5)
    if (same && same.until > this.time + seconds * .5) return
    if (same) same.until = this.time + seconds
    else this.zones.push({ x, y, r, side, dps, until: this.time + seconds })
    this.note('zone', x, y, side, r, seconds)
  }
  private earn(side: Side, amount: number) {
    const state = this.sides[side]
    if (this.time < state.starveUntil) return
    amount *= state.eco
    state.gold += amount
    state.stats.earned += amount
  }
  private note(k: FxKind, x: number, y: number, side: number, a = 0, b = 0, id = '', n = 0) {
    if (this.drawing && this.fx.length < 1500) this.fx.push({ k, x, y, side, a, b, id, n })
  }
  /** Returns the damage that got through. */
  private hurt(i: number, amount: number) {
    const side = this.sides[this.side[i]]
    if (this.time < side.safeUntil) return 0
    // Troops with their own core at their back hold on longer.
    if (this.side[i] ? this.x[i] > W - HOME : this.x[i] < HOME) amount *= this.guard
    if (this.time < side.guardUntil) amount *= .55
    const { guard } = this.broods[this.brood[i]]
    if (guard) amount *= 1 - guard
    if (this.time < this.marked[i]) amount *= 1 + this.markBy[i]
    if (this.time < this.sheltered[i]) amount *= 1 - this.shelterBy[i]
    this.impact[i]=Math.max(this.impact[i],Math.min(1,amount*5/this.max[i]))
    this.hp[i] -= amount
    return amount
  }
  /** What a blow leaves on the one who struck it: blood heals, thorns prick. */
  private recoil(i: number, dealt: number, foe: number, melee: boolean) {
    const leech = this.sides[this.side[i]].mods.leech + this.broods[this.brood[i]].leech
    if (leech) this.hp[i] = Math.min(this.max[i], this.hp[i] + dealt * leech)
    if (!melee) return
    const thorns = this.sides[this.side[foe]].mods.thorns + this.broods[this.brood[foe]].thorns
    if (thorns) this.hp[i] -= dealt * thorns
  }
  /** What a soldier's blow is worth against the one it hits. */
  private edge(i: number, foe: number, damage: number) {
    const { mods } = this.sides[this.side[i]], perk = this.broods[this.brood[i]], { armor, range } = UNITS[this.type[foe]]
    const vs = UNITS[this.type[i]].vs
    const match = armor === 'light' && range > 3 ? vs?.ranged ?? vs?.light : vs?.[armor]
    const worth = damage * (armor === 'heavy' ? mods.pierce + perk.pierce : armor === 'air' ? mods.flak + perk.flak : 1) * (match ?? 1)
    return perk.finish && this.hp[foe] < this.max[foe] * PERK.weak ? worth * (1 + perk.finish) : worth
  }
  /** Frost and fire that come with a hit. The stronger one stays. */
  private afflict(i: number, foe: number) {
    const perk = this.broods[this.brood[i]]
    if (perk.slow) this.chill(foe, perk.slow, PERK.slow)
    if (perk.burn) { this.burnBy[foe] = Math.max(this.time < this.burning[foe] ? this.burnBy[foe] : 0, perk.burn * this.sides[this.side[i]].mods.damage); this.burning[foe] = this.time + PERK.burn }
  }
  private chill(i: number, by: number, seconds: number) {
    this.slowBy[i] = this.time < this.slow[i] ? Math.max(this.slowBy[i], by) : by
    this.slow[i] = Math.max(this.slow[i], this.time + seconds)
  }
  /** Everyone of a side within a circle. */
  private around(side: number, x: number, y: number, r: number, run: (i: number) => void) {
    const head = this.heads[side]
    for (let cy = Math.max(0, Math.floor((y - r) / CELL)); cy <= Math.min(GH - 1, Math.floor((y + r) / CELL)); cy++) for (let cx = Math.max(0, Math.floor((x - r) / CELL)); cx <= Math.min(GW - 1, Math.floor((x + r) / CELL)); cx++) {
      for (let j = head[cy * GW + cx]; j >= 0; j = this.next[j]) if (this.alive[j] && Math.hypot(this.x[j] - x, this.y[j] - y) <= r) run(j)
    }
  }
  /** Area damage to everything the given side fights. `ranged` blows come from attack buildings, skills and strikes. */
  private blast(x: number, y: number, r: number, damage: number, side: Side, raze = 0, slow?: readonly [number, number], ranged = false) {
    const foe = 1 - side, head = this.heads[foe], { ward, dome } = this.sides[foe].mods, through = ranged ? ward : 1
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(GW - 1, Math.floor((x + r) / CELL))
    const y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(GH - 1, Math.floor((y + r) / CELL))
    let hits = 0
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      for (let j = head[cy * GW + cx]; j >= 0; j = this.next[j]) {
        if (!this.alive[j]) continue
        const d = Math.hypot(this.x[j] - x, this.y[j] - y)
        if (d > r + .3) continue
        this.hurt(j, damage * through * (1 - .4 * d / r))
        if (slow) { this.slow[j] = this.time + slow[1]; this.slowBy[j] = slow[0] }
        hits++
      }
    }
    if (raze) for (const s of this.structs) {
      if (s.alive && s.side === foe && this.gap(s, x, y) < r) this.batter(s, damage * raze * (ranged ? dome : 1))
    }
    this.note('blast', x, y, side, r, hits)
    return hits
  }
  /** The first blow of a charge: throws everyone around the victim back and hurts them. */
  private slam(i: number, victim: number, rate: number, impulse=1) {
    const { charge } = UNITS[this.type[i]], perk = this.broods[this.brood[i]], damage = charge!.damage * (1 + perk.slam), radius = charge!.radius * (1 + perk.area), { push } = charge!
    const x = this.x[victim], y = this.y[victim], head = this.heads[1 - this.side[i]]
    this.primed[i] = 0
    if (perk.again) this.readyAt[i] = this.time + PERK.again / perk.again
    const x0 = Math.max(0, Math.floor((x - radius) / CELL)), x1 = Math.min(GW - 1, Math.floor((x + radius) / CELL))
    const y0 = Math.max(0, Math.floor((y - radius) / CELL)), y1 = Math.min(GH - 1, Math.floor((y + radius) / CELL))
    let hits = 0
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let j = head[cy * GW + cx]; j >= 0; j = this.next[j]) {
      const d = Math.hypot(this.x[j] - x, this.y[j] - y), other = UNITS[this.type[j]]
      if (!this.alive[j] || d > radius + other.r || hits > 13) continue
      hits++
      this.hurt(j, damage * rate * (1 - .3 * Math.min(1, d / radius)))
      // Fliers are out of reach, giants hardly budge, and nobody is juggled.
      if (other.armor === 'air' || this.time < this.flung[j] + STEADY) continue
      const dx = this.x[j] - this.x[i], dy = this.y[j] - this.y[i], far = Math.hypot(dx, dy) || 1, speed = impulse * push * (other.r > .7 ? .3 : 1) * (1 - .35 * Math.min(1, d / radius)) / FLING
      this.throwX[j] = dx / far * speed; this.throwY[j] = dy / far * speed
      this.flung[j] = this.time + FLING
    }
    const team=this.company[i]
    if(team?.drill==='wedge') {
      this.charges[i]++
      this.lastRound[i]=team.rounds
      if(!team.firstHit)team.firstHit=this.ticks
    }
    this.note('slam', x, y, this.side[i], radius, hits, String(this.heading[i]), this.type[i])
  }
  /** Distance from a point to the edge of a building or wall. */
  gap(s: Struct, x: number, y: number) {
    const { wall } = s
    if (!wall) return Math.sqrt((s.x - x) ** 2 + (s.y - y) ** 2) - s.r
    const dx = wall.bx - wall.ax, dy = wall.by - wall.ay
    const k = Math.max(0, Math.min(1, ((x - wall.ax) * dx + (y - wall.ay) * dy) / (dx * dx + dy * dy)))
    return Math.sqrt((x - wall.ax - dx * k) ** 2 + (y - wall.ay - dy * k) ** 2) - .7
  }

  // ---- buildings -----------------------------------------------------------------------
  private batter(s: Struct, amount: number) {
    const own = this.sides[s.side]
    if (!s.alive || this.time < own.safeUntil) return
    if (this.time < own.guardUntil) amount *= .55
    if (s.kind === 'core' && this.stands(own.side)) amount *= STAND.hurt
    // Only actual hits benefit. Core fire and the late tie-break keep their original clocks.
    if (this.time > PERIL.after && s.kind !== 'core') amount *= 1 + Math.min(1, (this.time - PERIL.after) / 125)
    amount *= 1 + Math.max(0, (this.time - DECISIVE) / 30) * .3
    s.hp -= amount
    s.hurtAt = this.time
    if (s.hp <= 0) this.raze(s, true)
  }
  private raze(s: Struct, byEnemy: boolean) {
    s.alive = false; s.hp = 0
    this.breakSiege(s)
    // Crystals for work that had not begun are still in the purse.
    this.sides[s.side].gold += waiting(s)
    s.queue = []
    const foe = this.sides[1 - s.side]
    if (s.kind === 'core') {
      if (this.winner === null) this.winner = (1 - s.side) as Side
      this.note('raze', s.x, s.y, s.side, 4, 0, 'core', s.id)
      return
    }
    if (s.slot >= 0) {
      const slot = this.slots[s.side][s.slot]
      slot.struct = null; slot.ruin = true
      this.sides[s.side].stats.ruined++
    }
    if (s.kind === 'bastion') for (const post of this.sides[s.side].posts) if (post.struct === s) { post.struct = null; post.readyAt = this.time + BASTION.again }
    if (byEnemy) {
      foe.stats.razed++
      const prize = s.kind === 'gate' ? 80 : s.kind === 'wall' ? 40 : 30 + s.invested * .3
      const before = foe.gold
      this.earn((1 - s.side) as Side, prize * foe.mods.bounty)
      if (foe.gold > before) this.note('gold', s.x, s.y, 1 - s.side, foe.gold - before)
    }
    this.note(byEnemy ? 'raze' : 'ruin', s.x, s.y, s.side, s.r, 0, s.def?.id ?? s.kind, s.id)
    this.structs = this.structs.filter(other => other !== s)
    if (s.wall) this.survey()
  }
  /** Six pieces of free ground around the core, those that face the enemy first. */
  private posts(side: Side): Post[] {
    const { core } = this.sides[side], dir = side ? -1 : 1, { rock, slots, walls } = this.field, posts: Post[] = []
    const sites = slots.flat()
    for (const angle of [34, -34, 82, -82, 128, -128]) {
      let best = Infinity, x = 0, y = 0
      for (let turn = -60; turn <= 60; turn += 6) for (let r = 5.6; r < 10; r += .4) {
        const a = (angle + turn) * Math.PI / 180, px = core.x + dir * Math.cos(a) * r, py = core.y + Math.sin(a) * r
        if (px < 2.4 || py < 2.4 || px > W - 2.4 || py > H - 2.4 || rock[Math.floor(py) * W + Math.floor(px)]) continue
        // Building sites, walls and the other towers keep their distance; a little more room looks better.
        const site = Math.min(...sites.map(p => Math.hypot(p[0] - px, p[1] - py))), post = Math.min(9, ...posts.map(p => Math.hypot(p.x - px, p.y - py)))
        const wall = Math.min(9, ...walls.map(w => distanceToSegment(px, py, [w.ax, w.ay], [w.bx, w.by])))
        if (site < 3.9 || post < 3.4 || wall < 2.6) continue
        const cost = Math.abs(turn) * .05 + (r - 5.6) * 1.1 + Math.max(0, 4.9 - site) * 2 + Math.max(0, 4.2 - post) * 2
        if (cost < best) { best = cost; x = px; y = py }
      }
      if (best < Infinity) posts.push({ x, y, struct: null, readyAt: 0 })
    }
    return posts
  }
  /** Raises the core's own towers and keeps them at the level the core has earned. */
  private garrison(own: SideState) {
    const count = BASTIONS[own.core.level - 1], level = Math.max(1, own.core.level - 3)
    for (let i = 0; i < count && i < own.posts.length; i++) {
      const post = own.posts[i], max = BASTION.hp * LEVEL_HP[level - 1] * own.mods.build
      if (!post.struct) {
        if (this.time < post.readyAt) continue
        post.struct = this.addStruct({ side: own.side, kind: 'bastion', x: post.x, y: post.y, r: 1.5, hp: max, level, invested: BASTION.worth, arms: BASTION_WEAPON[own.side] })
        // They do not all fire at once.
        post.struct.clock = i * .7
        this.note('bastion', post.x, post.y, own.side)
      } else if (post.struct.level !== level) { post.struct.level = level; this.stretch(post.struct, max) }
    }
  }
  /** Whether a side has met the conditions for a building, apart from its price. */
  unlocked(side: Side, id: string): Refusal | null {
    const def = buildById.get(id), own = this.sides[side]
    if (!def || def.side !== side) return 'unknown'
    if (own.builds && !own.builds.includes(id)) return 'locked'
    if (own.core.level < def.core) return 'core'
    if (def.after && !own.built.has(def.after)) return 'after'
    if (def.limit && this.slots[side].filter(s => s.struct?.def === def).length >= def.limit) return 'limit'
    return null
  }
  private place(side: Side, id: string, index: number, level = 1): Struct | null {
    const def = buildById.get(id), slot = this.slots[side][index]
    if (!def || !slot || slot.struct) return null
    const max = def.hp * LEVEL_HP[level - 1] * this.sides[side].mods.build
    let invested = def.cost
    for (let l = 1; l < level; l++) invested += upgradeCost(def, l)
    const struct = this.addStruct({ side, kind: def.kind, def, x: slot.x, y: slot.y, r: 2.1, hp: max, level, slot: index, invested })
    // A new camp sends its first squad quickly; a new nest needs half a breath.
    struct.clock = def.kind === 'camp' ? def.period! * .6 : def.weapon ? def.weapon.cooldown * .5 : 0
    slot.struct = struct; slot.ruin = false
    this.sides[side].built.add(id)
    return struct
  }
  private pay(side: Side, amount: number) {
    this.sides[side].gold -= amount
    this.sides[side].stats.spent += amount
  }
  build(side: Side, index: number, id: string): Outcome {
    if (this.winner !== null) return 'over'
    const slot = this.slots[side][index], def = buildById.get(id)
    if (!slot || !def) return 'unknown'
    if (slot.struct) return 'taken'
    const why = this.unlocked(side, id)
    if (why) return why
    const price = this.buildPrice(side, def)
    if (this.sides[side].gold < price) return 'gold'
    this.pay(side, price)
    this.place(side, id, index)
    this.note('build', slot.x, slot.y, side, 0, 0, id)
    return null
  }
  buildPrice(side: Side, def: BuildDef) { return Math.round(def.cost * this.sides[side].mods.thrift) }
  /** Price of the next level, or null at the top. */
  upgradePrice(s: Struct): number | null {
    const { thrift } = this.sides[s.side].mods
    if (s.kind === 'core') return s.level < MAX_CORE ? Math.round(CORE_COST[s.level - 1] * thrift) : null
    return s.def && s.def.kind !== 'support' && s.level < MAX_LEVEL ? Math.round(upgradeCost(s.def, s.level) * thrift) : null
  }
  /** The last level needs a direction, which is final. */
  upgrade(s: Struct, pathId?: string): Outcome {
    if (this.winner !== null) return 'over'
    const price = this.upgradePrice(s), own = this.sides[s.side]
    if (!s.alive || price === null) return 'max'
    if (s.kind !== 'core' && own.core.level < coreForLevel(s.level + 1)) return 'core'
    if (own.gold < price) return 'gold'
    const last = s.kind !== 'core' && s.level === MAX_LEVEL - 1, path = last ? pathsOf(s.def!.id).find(p => p.id === pathId) : undefined
    if (last && !path) return 'path'
    this.pay(s.side, price)
    if (path) { s.path = path; this.temper(s) }
    s.level++; s.invested += price
    const max = s.kind === 'core' ? CORE_HP[s.level - 1] * own.mods.core : s.def!.hp * LEVEL_HP[s.level - 1] * own.mods.build
    // Raising the core also patches it up; it cannot be repaired any other way.
    s.hp = Math.min(max, s.hp + max - s.max + (s.kind === 'core' ? max * .22 : 0))
    s.max = max
    this.note('upgrade', s.x, s.y, s.side, s.level, 0, s.def?.id ?? 'core', s.id)
    if (s.kind === 'core') this.garrison(own)
    return null
  }
  /** Brings the weapon or the soldiers of a building in line with its direction and skills. */
  private temper(s: Struct) {
    const perk = perkOf(s.path!, s.ranks)
    if (s.def!.weapon) { s.arms = forge(s.def!.weapon, perk, s.path!); return }
    // Whoever has already marched out learns along with the camp.
    if (!s.brood) { s.brood = this.broods.length; this.kin.push(s.path!) }
    const more = (1 + perk.hp) / (1 + (this.broods[s.brood]?.hp ?? 0))
    this.broods[s.brood] = perk
    if (more !== 1) for (let i = 0; i < this.top; i++) if (this.alive[i] && this.brood[i] === s.brood) { this.hp[i] *= more; this.max[i] *= more }
  }
  /** Ranks of a skill, the ordered ones included. */
  rankOf(s: Struct, id: string) { return (s.ranks[id] ?? 0) + s.queue.filter(p => p.id === id).length }
  /** Price of the next rank of a skill, or null when there is none. */
  artPrice(s: Struct, id: string): number | null {
    const art = s.path?.arts.find(a => a.id === id), rank = this.rankOf(s, id)
    return art && rank < art.ranks ? Math.round(artCost(s.path!, art, rank) * this.sides[s.side].mods.thrift) : null
  }
  /** Orders the next rank of a skill. It is paid at once and worked on after everything ordered before it. */
  study(s: Struct, id: string): Outcome {
    if (this.winner !== null) return 'over'
    const art = s.path?.arts.find(a => a.id === id), price = this.artPrice(s, id)
    if (!s.alive || !art) return 'unknown'
    if (price === null) return 'done'
    if (this.sides[s.side].gold < price) return 'gold'
    const seconds = artSeconds(art, this.rankOf(s, id))
    this.pay(s.side, price)
    s.queue.push({ id, left: seconds, total: seconds, price })
    return null
  }
  refund(s: Struct) {
    // Work in progress returns half of its price, work that has not begun all of it.
    return Math.round(s.invested * (s.kind === 'support' ? .55 : .45) * (.4 + .6 * s.hp / s.max) + (s.queue[0]?.price ?? 0) * .5 + waiting(s))
  }
  demolish(s: Struct): Outcome {
    if (this.winner !== null) return 'over'
    if (!s.alive || s.slot < 0) return 'unknown'
    this.sides[s.side].gold += this.refund(s)
    s.alive = false
    this.breakSiege(s)
    this.slots[s.side][s.slot].struct = null
    this.structs = this.structs.filter(other => other !== s)
    this.note('mend', s.x, s.y, s.side, 0, 0, 'demolish')
    return null
  }
  /** A dispatch is tied to one camp, never to its replacement on the same site. */
  siegeState(side: Side, site: number, lane: number): Outcome {
    const own = this.sides[side], camp = this.slots[side][site]?.struct
    if (this.winner !== null) return 'over'
    if (camp?.kind !== 'camp' || !this.field.lanes[lane] || !Number.isInteger(lane)) return 'unknown'
    if (this.time < (own.siege?.ready ?? SIEGE.after)) return 'cooling'
    if (this.camps(side) < 2) return 'camps'
    if (this.time < Math.max(own.jamUntil, camp.jamUntil)) return 'busy'
    return own.gold < SIEGE.price ? 'gold' : null
  }
  besiege(side: Side, site: number, lane: number): Outcome {
    const why = this.siegeState(side, site, lane)
    if (why) return why
    const camp = this.slots[side][site].struct!, starts = this.time + SIEGE.prepare
    this.pay(side, SIEGE.price)
    camp.lane = lane
    this.sides[side].siege = { camp: camp.id, lane, starts, until: starts + SIEGE.duration,
      ready: this.time + SIEGE.cooldown, target: -1, spotted: false, broken: false }
    return null
  }
  private breakSiege(s: Struct) {
    const siege = this.sides[s.side].siege
    if (siege?.camp === s.id && this.time < siege.until) {
      siege.broken = true; siege.spotted = false; siege.target = -1
    }
  }
  assault(side: Side) {
    const own = this.sides[side], siege = own.siege
    if (!siege || siege.broken || this.time < siege.starts || this.time >= siege.until || this.time < own.jamUntil) return
    const camp = this.structById(siege.camp)
    if (camp && camp.jamUntil <= this.time) return siege
  }
  /** Forward observers on this road can concentrate existing batteries. The core is never marked. */
  private spot(side: Side) {
    const siege = this.assault(side)
    if (!siege) return
    let power = 0
    for (let i = 0; i < this.top && power < SIEGE.scouts; i++) {
      if (this.alive[i] && this.side[i] === side && this.lane[i] === siege.lane &&
          (side ? W - this.x[i] : this.x[i]) >= W / 2 - 4) power += UNITS[this.type[i]].bounty
    }
    siege.spotted = power >= SIEGE.scouts
    if (!siege.spotted || this.structById(siege.target)) return
    const way = this.field.lanes[siege.lane].way
    const y = this.config.jointAdvance && !side ? way[way.length-1][1] : way[0][1]
    let best = Infinity
    siege.target = -1
    for (const s of this.structs) {
      if (s.side === side || !s.alive || (s.kind !== 'camp' && s.kind !== 'battery')) continue
      const score = Math.abs(s.y - y) + Math.abs(s.x - W / 2) * .5 + 10 * s.hp / s.max + (s.kind === 'camp' ? 0 : 6)
      if (score < best) { best = score; siege.target = s.id }
    }
  }
  underFire(s: Struct) {
    return this.time > PERIL.after && s.hurtAt >= PERIL.after && this.time < s.hurtAt + SIEGE.repairDelay
  }
  repairShare(s: Struct) { return this.underFire(s) ? .12 : HAND_REPAIR }
  /** What the next hammer blow by hand costs. */
  repairPrice(s: Struct) {
    const share = Math.min(this.repairShare(s), 1 - s.hp / s.max)
    return Math.max(1, Math.round(this.worth(s) * REPAIR_SHARE * share * this.sides[s.side].mods.thrift))
  }
  private worth(s: Struct) { return s.wall ? 150 : s.invested }
  repair(s: Struct): Outcome {
    if (this.winner !== null) return 'over'
    if (!s.alive || s.kind === 'core') return 'unknown'
    if (s.hp >= s.max * .995) return 'whole'
    if (this.time < s.mendedAt + HAND_REPAIR_DELAY) return 'cooling'
    const price = this.repairPrice(s)
    if (this.sides[s.side].gold < price) return 'gold'
    this.pay(s.side, price)
    s.hp = Math.min(s.max, s.hp + s.max * this.repairShare(s))
    s.mendedAt = this.time
    this.note('mend', s.x, s.y, s.side, 1, 0, 'hand', s.id)
    return null
  }
  /** Research a building offers right now, in order; finished ones are left out. */
  projects(s: Struct): ResearchDef[] {
    const done = this.sides[s.side].done
    return (s.def?.research ?? []).map(id => researchById.get(id)!).filter(r => !done.has(r.id))
  }
  research(s: Struct, id: string): Outcome {
    if (this.winner !== null) return 'over'
    const own = this.sides[s.side], project = researchById.get(id)
    if (!s.alive || !project || !s.def?.research?.includes(id)) return 'unknown'
    if (own.done.has(id)) return 'done'
    if (this.structs.some(o => o.side === s.side && o.queue.some(p => p.id === id))) return 'busy'
    // What it builds on may still be waiting in the same hall: that will be finished first.
    if (project.after && !own.done.has(project.after) && !s.queue.some(p => p.id === project.after)) return 'after'
    if (own.core.level < (project.core ?? 1)) return 'core'
    if (own.gold < project.cost) return 'gold'
    this.pay(s.side, project.cost)
    s.queue.push({ id, left: project.seconds, total: project.seconds, price: project.cost })
    return null
  }
  /** The first project in line is finished. */
  private complete(s: Struct) {
    const { id } = s.queue.shift()!, project = researchById.get(id)
    if (project) { this.learn(s, project); return }
    s.ranks[id] = (s.ranks[id] ?? 0) + 1
    this.temper(s)
    this.note('art', s.x, s.y, s.side, s.ranks[id], 0, id, s.id)
  }
  private learn(s: Struct, project: ResearchDef) {
    const own = this.sides[s.side]
    own.done.add(project.id)
    if (project.points) { own.points += project.points; own.pointsTotal += project.points }
    if (project.skill) own.skills.push({ id: project.skill, readyAt: this.time })
    if (project.tower) own.towers = true
    for (const [key, value] of Object.entries(project.mods ?? {}) as [keyof Mods, number][]) {
      own.mods[key] = SHRINKING.has(key) ? own.mods[key] * (1 + value) : own.mods[key] + value
      if (key === 'core') this.stretch(own.core, CORE_HP[own.core.level - 1] * own.mods.core)
      if (key === 'build') for (const o of this.structs) if (o.side === s.side && o.def) this.stretch(o, o.def.hp * LEVEL_HP[o.level - 1] * own.mods.build)
      if (key === 'build') for (const { struct } of own.posts) if (struct) this.stretch(struct, BASTION.hp * LEVEL_HP[struct.level - 1] * own.mods.build)
      if (key === 'wall') for (const o of this.structs) if (o.wall && o.side === s.side) this.stretch(o, o.max * (1 + value / (own.mods.wall - value)))
      if (key === 'hp') for (let i = 0; i < this.top; i++) if (this.alive[i] && this.side[i] === s.side) {
        const max = UNITS[this.type[i]].hp * own.mods.hp * (1 + this.broods[this.brood[i]].hp)
        this.hp[i] *= max / this.max[i]; this.max[i] = max
      }
    }
    this.note('research', s.x, s.y, s.side, 0, 0, project.id, s.id)
  }
  private stretch(s: Struct, max: number) { s.hp *= max / s.max; s.max = max }

  // ---- skills and summons ---------------------------------------------------------------
  cast(side: Side, id: string, x = 0, y = 0): Outcome {
    if (this.winner !== null) return 'over'
    const own = this.sides[side], state = own.skills.find(s => s.id === id), def = skillById.get(id)
    if (!state || !def) return 'locked'
    if (this.time < state.readyAt) return 'cooling'
    state.readyAt = this.time + def.cooldown
    own.stats.skills++
    const until = this.time + (def.seconds ?? 0)
    if (id === 'muster' || id === 'drumroll') { own.hasteUntil = until; own.hasteBy = id === 'muster' ? .8 : .7 }
    else if (id === 'howl') { own.rageUntil = until; own.rageBy = .45; own.rushBy = .3 }
    else if (id === 'rage') { own.rageUntil = until; own.rageBy = .65; own.rushBy = 0 }
    else if (id === 'bulwark') own.guardUntil = until
    else if (id === 'renewal') {
      for (let i = 0; i < this.top; i++) if (this.alive[i] && this.side[i] === side) this.hp[i] = Math.min(this.max[i], this.hp[i] + this.max[i] * .6)
    } else if (id === 'thunder') this.blast(x, y, def.area!, 200, side, 2.6, undefined, true)
    else if (id === 'firestorm') {
      this.blast(x, y, def.area!, 50, side, 6, undefined, true)
      this.zones.push({ x, y, r: def.area!, side, dps: 46, until })
      this.note('zone', x, y, side, def.area!, def.seconds!)
    }
    this.note('cast', def.area ? x : own.core.x, def.area ? y : own.core.y, side, def.area ?? 0, def.seconds ?? 0, id)
    return null
  }
  resortState(side: Side, id: string): Outcome {
    const def = resortById.get(id), own = this.sides[side], ready = own.resortReady[id] ?? 0
    if (!def || def.side !== side) return 'unknown'
    if (this.winner !== null) return 'over'
    if (ready === Infinity) return 'spent'
    if (this.time > own.perilUntil) return 'calm'
    if (this.time < ready) return 'cooling'
    if (def.effect === 'horde' && !this.camps(side)) return 'camps'
    return own.gold < def.cost ? 'gold' : null
  }
  /** Something desperate that only an army on the brink may do. */
  resort(side: Side, id: string): Outcome {
    const why = this.resortState(side, id)
    if (why) return why
    const def = resortById.get(id)!, own = this.sides[side], foe = this.sides[1 - side], { core } = own
    this.pay(side, def.cost)
    own.resortReady[id] = def.cooldown ? this.time + def.cooldown : Infinity
    own.stats.skills++
    // Announced first, so the picture can still show whom it hits.
    this.note('resort', core.x, core.y, side, def.seconds ?? 0, 0, id)
    if (def.effect === 'horde') {
      const dir = side ? -1 : 1, reserve = this.reserve(side)
      for (const [unit, count] of def.troops!) for (let n = 0; n < Math.round(count * reserve) && own.count < SIDE_CAP; n++) {
        const a = (this.random() - .5) * 2.7, d = 4.4 + Math.sqrt(this.random()) * 7, x = core.x + dir * Math.cos(a) * d, y = core.y + Math.sin(a) * d
        const ok = this.passable(side, x, y)
        this.spawn(unit, side, ok ? x : core.x + dir * 4.4, ok ? y : core.y, -1, this.seasoned(own))
        own.stats.made++
      }
    } else if (def.effect === 'wrath') {
      for (let i = 0; i < this.top; i++) if (this.alive[i] && this.side[i] !== side) this.hurt(i, (WRATH.flat + this.max[i] * WRATH.share) * foe.mods.ward)
    } else {
      own.rageUntil = own.guardUntil = this.time + def.seconds!; own.rageBy = .8; own.rushBy = .2
      for (let i = 0; i < this.top; i++) if (this.alive[i] && this.side[i] === side) this.hp[i] = this.max[i]
    }
    return null
  }
  /** Rank of soldiers that come from the core or by a summons. */
  private seasoned(own: SideState) { return Math.max(1, Math.min(MAX_LEVEL - 1, own.core.level - 1)) }
  /** A windfall from outside the rules. */
  gift(side: Side, gold: number, points: number) {
    const own = this.sides[side]
    own.gold += gold; own.points += points; own.pointsTotal += points
    this.note('gift', own.core.x, own.core.y, side, gold, points)
  }
  aidState(side: Side, id: string): Outcome {
    const def = aidById.get(id), own = this.sides[side]
    if (!def || def.side !== side) return 'unknown'
    if (!own.aids.includes(id)) return 'locked'
    if (own.points < def.points) return 'points'
    if (this.time < (own.aidReady[id] ?? 0)) return 'cooling'
    return null
  }
  aidAmount(side: Side, id: string) {
    const def = aidById.get(id)!
    return def.effect === 'gold' ? Math.round((def.amount! + 45 * this.sides[side].core.level) * (.5 + .5 * this.sides[side].eco)) : 0
  }
  summon(side: Side, id: string): Outcome {
    if (this.winner !== null) return 'over'
    const why = this.aidState(side, id)
    if (why) return why
    const def = aidById.get(id)!, own = this.sides[side], foe = this.sides[1 - side]
    own.points -= def.points
    own.aidReady[id] = this.time + def.cooldown * own.mods.aid
    own.stats.aids++
    let x = own.core.x, y = own.core.y
    const until = this.time + (def.seconds ?? 0)
    if (def.effect === 'gold') own.gold += this.aidAmount(side, id)
    else if (def.effect === 'shield') own.safeUntil = until
    else if (def.effect === 'jam') { foe.jamUntil = until; x = foe.core.x; y = foe.core.y }
    else if (def.effect === 'starve') { foe.starveUntil = until; x = foe.core.x; y = foe.core.y }
    else if (def.effect === 'mend') {
      for (const s of this.structs) if (s.side === side && s.kind !== 'core') s.hp = Math.min(s.max, s.hp + s.max * def.amount!)
    } else if (def.effect === 'troops') {
      [x, y] = this.muster(side)
      this.deploy(def.unit!,side,x,y,def.count!,-1,this.seasoned(own))
      own.stats.made += def.count!
    } else {
      const spot = this.densest(side, 0, W) ?? [(foe.core.x + own.core.x) / 2, 23, 0]
      x = spot[0]; y = spot[1]
      for (let n = 0; n < 6; n++) {
        const sy = Math.max(2, Math.min(H - 2, y - 11 + n * 4.4))
        this.strikes.push({ look: side ? 'emperor' : 'loong', side, x0: own.core.x, y0: own.core.y, x, y: sy, from: own.core.id, launched: this.time,
          lands: this.time + 1.1 + n * .17, damage: def.amount!, raze: 190, radius: 4, target: null, sweep: true })
      }
    }
    this.note('aid', x, y, side, def.count ?? 0, def.seconds ?? 0, id)
    return null
  }
  /** Where summoned troops appear: behind their own front line on walkable ground. */
  private muster(side: Side): [number, number] {
    const own = this.sides[side].core, dir = side ? -1 : 1
    const wanted = this.front - dir * 9
    const x = side ? Math.max(wanted, 34) : Math.min(wanted, 50)
    const cx = side ? Math.min(x, own.x - 6) : Math.max(x, own.x + 6)
    let sum = 0, n = 0
    for (let i = 0; i < this.top; i++) if (this.alive[i] && this.side[i] === side && Math.abs(this.x[i] - cx) < 7) { sum += this.y[i]; n++ }
    const cy = n > 4 ? sum / n : own.y
    for (let r = 0; r < 24; r += 1.5) for (let a = 0; a < 8; a++) {
      const px = cx - dir * r * Math.abs(Math.cos(a * Math.PI / 4)), py = cy + r * Math.sin(a * Math.PI / 4)
      if (this.passable(side, px, py) && this.passable(side, px + 1, py) && this.passable(side, px - 1, py) && this.passable(side, px, py + 1) && this.passable(side, px, py - 1)) return [px, py]
    }
    return [own.x + dir * 6, own.y]
  }
  /** The thickest crowd of enemies between two x positions, or near a point. */
  densest(side: Side, fromX: number, toX: number, cx?: number, cy?: number, reach = Infinity, except?: readonly { x: number; y: number }[]): [number, number, number] | null {
    const crowd = this.crowd[1 - side], own = this.sides[side].core
    let best = 0, at = -1
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
      const i = gy * GW + gx
      if (!crowd[i]) continue
      const x = (gx + .5) * CELL, y = (gy + .5) * CELL
      if (x < fromX || x > toX || (cx !== undefined && Math.hypot(x - cx, y - cy!) > reach)) continue
      if (except?.some(e => Math.hypot(e.x - x, e.y - y) < 5)) continue
      let v = crowd[i]
      if (gx) v += crowd[i - 1] * .5
      if (gx < GW - 1) v += crowd[i + 1] * .5
      if (gy) v += crowd[i - GW] * .5
      if (gy < GH - 1) v += crowd[i + GW] * .5
      // Trouble close to home comes first.
      v *= 1 + Math.max(0, 26 - Math.hypot(x - own.x, y - own.y)) * .04
      if (v > best) { best = v; at = i }
    }
    if (at < 0) return null
    return [(at % GW + .5) * CELL, (Math.floor(at / GW) + .5) * CELL, best]
  }

  // ---- one step -------------------------------------------------------------------------
  step() {
    if (this.winner !== null) return
    this.time += STEP; this.ticks++
    if(!this.config.legacyMarch && this.sides[0].count+this.sides[1].count>=320)this.drilled=true
    this.index()
    this.economy()
    this.weather()
    this.batteries()
    this.landArrows()
    this.troops()
    if((this.drilled||this.field.bridges[0]?.length>12) && this.sides[0].count+this.sides[1].count>680)this.separate(true)
    this.separate()
    // A deep stack presses the next rank into the one in front. Sweep back
    // through it after each projection, so the correction can travel upstream.
    if(this.sides[0].count+this.sides[1].count>360)this.separate(true)
    if(this.sides[0].count+this.sides[1].count>720)this.separate()
    // Only deep columns near an opening need the extra sweeps.
    if(this.config.rightOfWay && this.sides[0].count+this.sides[1].count>680){
      this.separate(true,true)
      this.separate(false,true)
      // Opposing flows at parallel crossings can leave a second stack at the railings.
      if(this.config.pairedFronts && this.field.bridges.length>1){
        this.separate(true,true)
        this.separate(false,true)
      }
    }
    this.sweep()
  }
  private index() {
    for (const s of [0, 1] as const) { this.traffic[s].fill(0); this.heads[s].fill(-1); this.crowd[s].fill(0) }
    this.fine.fill(-1)
    for (let i = 0; i < this.top; i++) {
      if (!this.alive[i]) continue
      const c = Math.min(GH - 1, Math.floor(this.y[i] / CELL)) * GW + Math.min(GW - 1, Math.floor(this.x[i] / CELL)), s = this.side[i] as Side
      this.impact[i]=Math.max(0,this.impact[i]-.23)
      if(!this.fighting[i]) this.traffic[s][this.lane[i]]++
      const immobile=!this.fighting[i] && (this.x[i]-this.px[i])**2+(this.y[i]-this.py[i])**2<.0025
      this.stalled[i]=immobile?Math.min(250,this.stalled[i]+1):0
      this.advance[i]=(s?-1:1)*(this.x[i]-this.px[i])/STEP
      this.next[i] = this.heads[s][c]; this.heads[s][c] = i
      this.crowd[s][c] += Math.sqrt(UNITS[this.type[i]].bounty)
      const f = Math.min(H - 1, Math.floor(this.y[i])) * W + Math.min(W - 1, Math.floor(this.x[i]))
      this.fineNext[i] = this.fine[f]; this.fine[f] = i
    }
    if(this.ticks%9===1){
      countQueues(this.crossings,this)
      if(this.config.fieldReserves && !this.reservesDispatched)
        this.reservesDispatched=!mobilize(this,this.crossings,this.company,this.lane,this.stage)
    }
    if (this.ticks % 8) return
    // The front is where the foremost tenth of each army stands.
    const lead = [6, W - 6]
    for (const s of [0, 1] as const) {
      const columns = new Float32Array(GW)
      let total = 0
      for (let i = 0; i < GW * GH; i++) { columns[i % GW] += this.crowd[s][i]; total += this.crowd[s][i] }
      let seen = 0
      for (let k = 0; k < GW; k++) {
        const gx = s ? k : GW - 1 - k
        seen += columns[gx]
        if (total > 0 && seen >= total * .1) { lead[s] = (gx + .5) * CELL; break }
      }
    }
    this.front += ((lead[0] + lead[1]) / 2 - this.front) * .12
  }
  /** How fast a building works for its state of repair. */
  efficiency(s: Struct) {
    const share = s.hp / s.max, pace = share >= SOUND ? 1 : .3 + .7 * share / SOUND
    return this.time < s.snagUntil ? pace * (1 - s.snagBy) : pace
  }
  income(side: Side) {
    const own = this.sides[side]
    return this.time < own.starveUntil ? 0 : CORE_INCOME[own.core.level - 1] * own.eco * own.mods.income * this.incomeMod
  }
  moonlit() { return this.config.twist === 'bloodmoon' && this.time % 60 > 45 }
  private economy() {
    for (const own of this.sides) {
      const gain = this.income(own.side) * STEP
      own.gold += gain; own.stats.earned += gain
    }
    if (this.time > BURNING) {
      // The side that has been pushed back burns faster, so a stalemate still finds its winner.
      const lead = this.front / W
      for (const own of this.sides) own.core.hp -= own.core.max * .0075 * (own.side ? lead : 1 - lead) * 2 * STEP
      const [a, b] = this.sides
      const fallen = a.core.hp / a.core.max <= b.core.hp / b.core.max ? a.core : b.core
      if (fallen.hp <= 0) { this.raze(fallen, true); return }
    }
    if (!this.mobilizedUntil && this.time >= MOBILIZE.after && this.time < DECISIVE &&
        this.sides[0].count + this.sides[1].count >= MOBILIZE.total &&
        this.sides.every(s => s.count >= MOBILIZE.each && this.camps(s.side) >= MUSTER_CAMPS)) {
      this.mobilizedUntil = this.time + MOBILIZE.duration
    }
    for (const own of this.sides) { this.rally(own); this.garrison(own) }
    this.guard = HOME_GUARD + (1 - HOME_GUARD) * Math.max(0, Math.min(1, (this.time - PERIL.after) / 165))
    for (const s of [...this.structs]) {
      if (!s.alive) continue
      const own = this.sides[s.side]
      if (s.wall) {
        if (own.mods.wall > 1 && s.hp < s.max && this.time > s.hurtAt + 6) s.hp = Math.min(s.max, s.hp + s.max * .006 * STEP)
        if (own.auto && s.auto && this.time > s.hurtAt + 4) this.mend(s, .5)
        continue
      }
      // The core looks after its own towers.
      if (s.kind === 'bastion' && s.hp < s.max && this.time > s.hurtAt + 5) s.hp = Math.min(s.max, s.hp + s.max * .02 * STEP)
      if (!s.def) continue
      const pace = s.def.kind === 'support' ? .55 : 1
      s.hp -= s.max / WEAR_SECONDS * this.wearMod * own.mods.wear * pace * STEP
      if (s.hp <= 0) { this.raze(s, false); continue }
      if (own.auto && s.auto) this.mend(s, 1)
      if (s.queue.length && this.time >= s.jamUntil) {
        s.queue[0].left -= STEP * this.efficiency(s) * own.mods.study
        if (s.queue[0].left <= 0) this.complete(s)
      }
      if (s.def.kind === 'camp') this.train(s, own)
    }
  }
  /** Whether everything meant for a crisis has charged, and how far along it is, from 0 to 1. */
  get charged() { return this.time >= PERIL.after }
  get charge() { return this.charged ? 1 : this.time / PERIL.after }
  /** Camps of a side that stand. */
  camps(side: Side) {
    let camps = 0
    for (const s of this.structs) if (s.alive && s.side === side && s.kind === 'camp') camps++
    return camps
  }
  /** The part of a full muster these camps can spare, from 0 to 1. */
  reserve(side: Side) { return Math.min(1, this.camps(side) / MUSTER_CAMPS) }
  /** Whether the core fights for itself instead of sending help. */
  stands(side: Side) { return this.charged && !this.sides[side].relief }
  /** Sends help from the core while the army is nearly gone. */
  private rally(own: SideState) {
    if (!this.charged) return
    const foe = this.sides[1 - own.side]
    const share = foe.power >= RELIEF_FOES ? own.power / (own.power + foe.power) : 1, short = share < RELIEF_SHARE
    // Heads are counted here, not strength: a handful of giants is still a handful.
    if (foe.count >= PERIL.foes && own.count < (own.count + foe.count) * PERIL.share) own.perilUntil = this.time + PERIL.linger
    if (!own.relief || !short || this.time < own.reliefAt || this.time < own.jamUntil) return
    const reserve = this.reserve(own.side)
    if (!reserve) return
    own.reliefAt = this.time + RELIEF_EVERY
    const { core } = own, dir = own.side ? -1 : 1
    let sent = 0
    for (const [unit, count] of RELIEF[own.side][core.level - 1]) for (let n = 0; n < Math.round(count * reserve) && own.count < SIDE_CAP; n++, sent++) {
      // They fan out in front of the core.
      const a = (this.random() - .5) * 2.4, d = 4.4 + this.random() * 2, x = core.x + dir * Math.cos(a) * d, y = core.y + Math.sin(a) * d
      const ok = this.passable(own.side, x, y)
      this.spawn(unit, own.side, ok ? x : core.x + dir * 4.4, ok ? y : core.y, -1, this.seasoned(own))
    }
    own.stats.made += sent
    this.note('relief', core.x, core.y, own.side, sent)
  }
  private mend(s: Struct, rate: number) {
    if (this.underFire(s)) return
    const share = s.hp / s.max
    if (share < .82) s.mending = true
    if (share >= .995) s.mending = false
    if (!s.mending) return
    // Masons can hardly work while the building is under fire.
    if (this.time < s.hurtAt + 2) rate *= .25
    const own = this.sides[s.side], part = Math.min(1 - share, AUTO_RATE * rate * STEP)
    const price = this.worth(s) * REPAIR_SHARE * AUTO_MARKUP * part * own.mods.thrift
    if (own.gold < price) return
    this.pay(s.side, price)
    s.hp += s.max * part
  }
  /** A definition previews a new yard, which comes after every standing one. */
  convoyRate(s: Struct | BuildDef) {
    const def = 'level' in s ? s.def : s, id = 'level' in s ? s.id : Infinity
    if (def?.unit !== 'ram' || this.time >= CONVOY.full ||
        !this.structs.some(o => o.alive && o.side === s.side && o.def === def && o.id < id)) return 1
    return CONVOY.rate + (1 - CONVOY.rate) * Math.max(0, this.time - CONVOY.expand) / (CONVOY.full - CONVOY.expand)
  }
  trainingRate(s: Struct | BuildDef) {
    const own = this.sides[s.side], placed = 'level' in s
    let rate = placed ? LEVEL_OUTPUT[s.level - 1] * own.mods.produce * this.efficiency(s) * (1 + this.broods[s.brood].pace)
      : LEVEL_OUTPUT[0] * own.mods.produce
    if (this.time < own.hasteUntil) rate *= 1 + own.hasteBy
    if (this.moonlit()) rate *= 1.8
    if ((placed ? s.def : s)?.unit === 'ram') rate *= this.convoyRate(s)
    // A long supply column waits at the yard instead of endlessly feeding
    // the rear of a blocked bridge. Siege machines and airborne units bypass it.
    const type=(placed?s.def:s)?.unit
    if(type && type!=='ram' && type!=='falcon' && type!=='bat'){
      const reserve=Math.max(0,own.count-140-this.field.lanes.length*64)
      rate/=1+(reserve/245)**1.5
    }
    if (this.mobilizing) rate *= MOBILIZE.rate
    return rate
  }
  private train(s: Struct, own: SideState) {
    if (this.time < own.jamUntil || this.time < s.jamUntil) return
    const def = s.def!, perk = this.broods[s.brood]
    s.clock += STEP * this.trainingRate(s)
    const wanted = def.squad! * own.mods.squad * (1 + perk.squad) + s.carry, squad = Math.floor(wanted + 1e-6)
    if (s.clock < def.period! || own.count + squad > SIDE_CAP) { s.clock = Math.min(s.clock, def.period!); return }
    s.clock -= def.period!
    // Fractions add up until they make one more soldier.
    s.carry = Math.max(0, wanted - squad)
    const dir = s.side ? -1 : 1
    const unit=UNITS[unitIndex.get(def.unit!)!]
    // Start with the front rank clear of the camp and the rear rank on its threshold.
    const depth=station(drillFor(unit),squad-1,squad,unit.r).depth
    const company=this.deploy(def.unit!,s.side,s.x+dir*(2.5+Math.min(3.4,depth)),s.y,squad,s.lane,s.level,s.brood)
    if(company && s.duty)company.duty=s.duty
    own.stats.made += squad
    // Whoever comes along is a soldier of its own kind, without the skills of this camp.
    for (s.escort += perk.escort; s.escort >= .999; s.escort--) { this.spawn(s.path!.escort!, s.side, s.x + dir * 2.4, s.y + (s.escort % 2 ? 1.4 : -1.4), s.lane, MAX_LEVEL - 1); own.stats.made++ }
    this.note('squad', s.x, s.y, s.side, squad, 0, '', s.id)
  }
  private weather() {
    this.zones = this.zones.filter(z => z.until > this.time)
    for (const z of this.zones) this.scorch(z)
    if (this.config.twist === 'starfall' && this.ticks % 210 === 0) {
      const x = 28 + this.random() * 28, y = 6 + this.random() * (H - 12)
      this.note('meteor', x, y, -1, 4)
      this.strikes.push({ look: 'meteor', side: 0, x0: x + 12, y0: y - 20, x, y, from: -1, launched: this.time, lands: this.time + 1.4, damage: 95, raze: 0, radius: 4, target: null })
      this.strikes.push({ look: 'meteor', side: 1, x0: x + 12, y0: y - 20, x, y, from: -2, launched: this.time, lands: this.time + 1.4, damage: 95, raze: 0, radius: 4, target: null })
    }
    if (this.config.twist === 'bloodmoon' && Math.abs(this.time % 60 - 45) < STEP / 2) this.note('moon', W / 2, H / 2, -1)
  }
  private scorch(z: Zone) {
    const head = this.heads[1 - z.side], { ward } = this.sides[1 - z.side].mods
    const x0 = Math.max(0, Math.floor((z.x - z.r) / CELL)), x1 = Math.min(GW - 1, Math.floor((z.x + z.r) / CELL))
    const y0 = Math.max(0, Math.floor((z.y - z.r) / CELL)), y1 = Math.min(GH - 1, Math.floor((z.y + z.r) / CELL))
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let j = head[cy * GW + cx]; j >= 0; j = this.next[j]) {
      if (Math.hypot(this.x[j] - z.x, this.y[j] - z.y) < z.r && UNITS[this.type[j]].armor !== 'air') this.hurt(j, z.dps * ward * STEP)
    }
  }
  private batteries() {
    for (const own of this.sides) {
      if (own.siege && this.ticks % 6 === 0) this.spot(own.side)
      const core = own.core, stand = this.stands(own.side)
      this.turrets[own.side] += STEP
      if (this.turrets[own.side] >= (stand ? STAND.pace : 1)) {
        const spot = this.densest(own.side, 0, W, core.x, core.y, stand ? STAND.reach : 13)
        if (spot) {
          this.turrets[own.side] = 0
          this.note('turret', spot[0], spot[1], own.side, core.x, core.y, '', stand ? 1 : 0)
          this.blast(spot[0], spot[1], stand ? 2.8 : 2.2, (46 + 12 * core.level) * (stand ? STAND.power : 1), own.side)
        }
      }
    }
    for (const s of this.structs) {
      if (s.def && s.alive && this.sides[s.side].towers) this.guardShot(s)
    }
    for (const s of this.structs) {
      const weapon = s.arms ?? s.def?.weapon
      if (!weapon || !s.alive || this.time < s.jamUntil) continue
      const own = this.sides[s.side]
      const focus = this.breach(weapon) && this.assault(s.side)
      const marked = focus && focus.spotted && this.structById(focus.target)
      // Keep shells landing inside the five-second repair window while observers
      // hold the crossing. An interrupted order immediately loses the reload bonus.
      const volley = marked && marked.kind === 'camp' && Math.hypot(marked.x - s.x, marked.y - s.y) <= weapon.range
      s.clock += STEP * this.efficiency(s) / own.mods.cooldown / (weapon.look === 'flame' || weapon.look === 'bolt' || weapon.look === 'meteor' || s.kind === 'bastion' ? 1 : this.dragonMod) * (volley ? BREACH.rate : 1)
      if (s.clock < weapon.cooldown) continue
      const aim = this.aim(s, weapon)
      if (!aim) { s.clock = weapon.cooldown; continue }
      s.clock = 0
      const power = LEVEL_OUTPUT[s.level - 1] ** .8 * own.mods.battery
      const focused = volley && aim.struct === marked
      this.strikes.push({ look: weapon.look, side: s.side, x0: s.x, y0: s.y, x: aim.x, y: aim.y, from: s.id, launched: this.time, lands: this.time + weapon.flight,
        damage: weapon.damage * power, raze: (weapon.raze ?? 0) * power * (focused ? BREACH.multiplier : 1),
        radius: weapon.radius * own.mods.area, target: aim.struct, weapon })
      this.note('launch', s.x, s.y, s.side, aim.x, aim.y, weapon.look, s.id)
      if (weapon.twin) this.again(s, weapon, aim, this.strikes[this.strikes.length - 1])
    }
    if (!this.strikes.length) return
    const due = this.strikes.filter(strike => strike.lands <= this.time)
    if (!due.length) return
    this.strikes = this.strikes.filter(strike => strike.lands > this.time)
    for (const strike of due) if (!this.screened(strike)) this.land(strike)
  }
  /** The other shots of a building that strikes several places at once. With only one target around they all go there. */
  private again(s: Struct, weapon: Weapon, first: { x: number; y: number; struct: Struct | null }, strike: Strike) {
    const hit: { x: number; y: number }[] = [first], { struct } = first
    const kinds = struct && (struct.kind === 'core' ? ['core'] : ['camp', 'battery', 'support', 'bastion'])
    const near = kinds && this.structs.filter(o => o !== struct && o.alive && o.side !== s.side && kinds.includes(o.kind) && Math.hypot(o.x - s.x, o.y - s.y) <= weapon.range)
      .sort((a, b) => Math.hypot(a.x - first.x, a.y - first.y) - Math.hypot(b.x - first.x, b.y - first.y))
    for (let n = 0; n < Math.round(weapon.twin!); n++) {
      const spot = struct ? null : this.densest(s.side, 0, W, s.x, s.y, weapon.range, hit), target = struct && (near![n] ?? struct)
      const x = target?.x ?? spot?.[0] ?? first.x, y = target?.y ?? spot?.[1] ?? first.y, delay = .16 * (n + 1)
      hit.push({ x, y })
      this.strikes.push({ ...strike, x, y, target, damage: strike.damage * PERK.twin, raze: strike.raze * PERK.twin, radius: strike.radius * PERK.small, launched: this.time + delay, lands: this.time + delay + weapon.flight })
      this.note('twin', s.x, s.y, s.side, x, y, weapon.look, s.id)
    }
  }
  /** Whether an engine of the other side shoots this one down. Each try that works costs it some of its own reload. */
  private screened(strike: Strike) {
    if (!strike.weapon || strike.weapon.look === 'flame') return false
    for (const s of this.structs) {
      const { arms } = s
      if (!arms?.screen || !s.alive || s.side === strike.side || this.time < s.jamUntil || s.clock < arms.cooldown * PERK.toll || Math.hypot(s.x - strike.x, s.y - strike.y) > PERK.screen) continue
      if (this.random() >= arms.screen) continue
      s.clock -= arms.cooldown * PERK.toll
      this.note('screen', strike.x, strike.y, s.side, s.x, s.y, arms.look, s.id)
      return true
    }
    return false
  }
  /** The tower beside a building picks off whoever comes closest. */
  private guardShot(s: Struct) {
    s.watch -= STEP * this.efficiency(s)
    if (s.watch > 0) return
    const x = towerX(s), i = this.closest((1 - s.side) as Side, x, s.y, TOWER.reach)
    if (i < 0) { s.watch = .25; return }
    s.watch = TOWER.every
    this.note('tower', this.x[i], this.y[i], s.side, x, s.y, '', s.id)
    this.blast(this.x[i], this.y[i], TOWER.radius, TOWER.damage * this.sides[s.side].mods.guard * (1 + (s.level - 1) * .25), s.side)
  }
  private closest(side: Side, x: number, y: number, reach: number) {
    const head = this.heads[side]
    let best = -1, near = reach * reach
    for (let cy = Math.max(0, Math.floor((y - reach) / CELL)); cy <= Math.min(GH - 1, Math.floor((y + reach) / CELL)); cy++) {
      for (let cx = Math.max(0, Math.floor((x - reach) / CELL)); cx <= Math.min(GW - 1, Math.floor((x + reach) / CELL)); cx++) {
        for (let j = head[cy * GW + cx]; j >= 0; j = this.next[j]) {
          const d = (this.x[j] - x) ** 2 + (this.y[j] - y) ** 2
          if (this.alive[j] && this.hp[j] > 0 && d < near) { near = d; best = j }
        }
      }
    }
    return best
  }
  /** Splitting beyond a single outer gate still funnels both armies through it. */
  get bottleneck() {
    return this.field.lanes.length === 1 || this.field.map.walls?.[0]?.gates.length === 1
  }
  private breach(weapon: Weapon) {
    return this.time >= BREACH.after && this.bottleneck &&
      (weapon.prey === 'batteries' || weapon.prey === 'camps')
  }
  private aim(s: Struct, weapon: Weapon): { x: number; y: number; struct: Struct | null } | null {
    const siege = this.assault(s.side)
    if (siege?.spotted && weapon.raze) {
      const target = this.structById(siege.target)
      if (target && Math.hypot(target.x - s.x, target.y - s.y) <= weapon.range &&
          (weapon.prey !== 'batteries' || target.kind === 'battery' || this.breach(weapon)) &&
          (weapon.prey !== 'camps' || target.kind === 'camp')) return { x: target.x, y: target.y, struct: target }
    }
    // Once scouts signal, dive on the defenders in front of the siege train.
    // Stay within the nest's usual range, and fall back to normal targeting if clear.
    if(this.config.jointAdvance && siege?.spotted && weapon.look==='wyvern'){
      const way=this.field.lanes[siege.lane].way
      const [x,y]=way[way.length-1]
      const knot=this.densest(s.side,W/2-4,x+3,x,y,10)
      if(knot && knot[2]>=1.4 && Math.hypot(knot[0]-s.x,knot[1]-s.y)<=weapon.range)
        return {x:knot[0],y:knot[1],struct:null}
    }
    const foes = this.structs.filter(o => o.alive && o.side !== s.side && !o.wall)
    const pick = (kinds: StructKind[]) => {
      const list = foes.filter(o => kinds.includes(o.kind) && Math.hypot(o.x - s.x, o.y - s.y) <= weapon.range)
      if (!list.length) return null
      // Finish what is already shaken, with a little whim so shots spread out.
      list.sort((a, b) => a.hp - b.hp)
      const o = list[Math.min(list.length - 1, Math.floor(this.random() ** 1.6 * list.length))]
      return { x: o.x, y: o.y, struct: o }
    }
    const crowd = (least: number) => {
      const spot = this.densest(s.side, 0, W, s.x, s.y, weapon.range)
      return spot && spot[2] >= least ? { x: spot[0], y: spot[1], struct: null } : null
    }
    if (weapon.prey === 'units') return crowd(weapon.look === 'flame' ? .1 : 1.4)
    if (weapon.prey === 'camps') return pick(['camp']) ?? pick(['support', 'battery', 'bastion']) ?? pick(['core']) ?? crowd(1)
    if (weapon.prey === 'batteries') return pick(['battery', 'bastion']) ?? pick(['camp', 'support']) ?? pick(['core']) ?? crowd(1)
    if (weapon.prey === 'field') return (this.random() < .55 ? crowd(3) : null) ?? pick(['camp', 'battery', 'support', 'bastion']) ?? crowd(.1)
    return (this.random() < .5 ? crowd(12) : null) ?? pick(['camp', 'battery', 'support', 'bastion']) ?? crowd(1) ?? pick(['core'])
  }
  private land(strike: Strike) {
    // Stones that fall from the sky belong to nobody, so no armour is made for them.
    const { weapon, side } = strike, ranged = !!weapon || !!strike.sweep, { dome } = this.sides[1 - side].mods
    let { x, y } = strike
    const s = strike.target
    if (s?.alive) {
      this.batter(s, strike.raze * dome * (s.kind === 'core' ? .5 * (1 + (weapon?.core ?? 0)) : 1))
      if (weapon?.jam && (s.kind === 'camp' || weapon.hush && s.kind !== 'core')) s.jamUntil = Math.max(s.jamUntil, this.time + weapon.jam)
      if (weapon?.spread) for (const o of [...this.structs]) {
        if (o !== s && o.alive && o.side === s.side && !o.wall && o.kind !== 'core' && Math.hypot(o.x - s.x, o.y - s.y) < 8.5) this.batter(o, strike.raze * dome * weapon.spread)
      }
    } else if (!s && !strike.sweep && weapon) {
      // Crowds keep moving while the shot is in the air.
      const spot = this.densest(side, 0, W, x, y, 6)
      if (spot) { x = spot[0]; y = spot[1] }
    }
    this.note('impact', x, y, side, strike.radius, strike.sweep ? 1 : 0, strike.look, strike.from)
    this.blast(x, y, strike.radius, strike.damage, side, strike.sweep ? strike.raze / strike.damage : 0, weapon?.slow, ranged)
    if (weapon?.forged) this.gifts(strike, weapon, x, y)
    else if (weapon?.burn) {
      this.zones.push({ x, y, r: strike.radius, side, dps: weapon.burn[0], until: this.time + weapon.burn[1] })
      this.note('zone', x, y, side, strike.radius, weapon.burn[1])
    }
  }
  /** Whatever the direction of a building adds to its hits. */
  private gifts(strike: Strike, weapon: Weapon, x: number, y: number) {
    const { side, radius } = strike, foe = (1 - side) as Side, own = this.sides[side]
    if (weapon.burn) this.ignite(x, y, radius, side, weapon.burn[0], weapon.burn[1])
    if (weapon.mark) this.around(foe, x, y, radius, j => { this.markBy[j] = this.time < this.marked[j] ? Math.max(this.markBy[j], weapon.mark!) : weapon.mark!; this.marked[j] = this.time + PERK.mark })
    if (weapon.push) {
      const dir = side ? -1 : 1
      this.around(foe, x, y, radius, j => {
        const other = UNITS[this.type[j]]
        if (other.armor === 'air' || this.time < this.flung[j] + STEADY) return
        // Away from the building that shot, so a crowd is driven back rather than scattered.
        const dx = x - strike.x0, dy = y - strike.y0, far = Math.hypot(dx, dy), speed = weapon.push! * (other.r > .7 ? .3 : 1) / FLING
        this.throwX[j] = (far > 1 ? dx / far : dir) * speed; this.throwY[j] = (far > 1 ? dy / far : 0) * speed
        this.flung[j] = this.time + FLING
      })
      this.note('gust', x, y, side, radius, weapon.push)
    }
    if (weapon.chain) {
      const hit = new Set<number>()
      this.around(foe, x, y, radius, j => { hit.add(j) })
      let cx = x, cy = y
      for (let n = 0; n < Math.round(weapon.chain); n++) {
        let next = -1, near = Infinity
        this.around(foe, cx, cy, PERK.leap, j => { const d = Math.hypot(this.x[j] - cx, this.y[j] - cy); if (!hit.has(j) && d < near) { near = d; next = j } })
        if (next < 0) break
        this.note('arc', cx, cy, side, this.x[next], this.y[next])
        cx = this.x[next]; cy = this.y[next]
        this.around(foe, cx, cy, PERK.spark, j => { hit.add(j); this.hurt(j, strike.damage * PERK.chain * this.sides[foe].mods.dome) })
      }
    }
    if (weapon.mend) {
      this.around(side, x, y, PERK.mend, j => { this.hp[j] = Math.min(this.max[j], this.hp[j] + weapon.mend!) })
      this.note('rain', x, y, side, PERK.mend)
    }
    if (weapon.raise) for (let n = 0; n < Math.round(weapon.raise[1]) && own.count < SIDE_CAP; n++) {
      const a = this.random() * Math.PI * 2, sx = x + Math.cos(a) * 2.6, sy = y + Math.sin(a) * 2.6
      if (!this.passable(side, sx, sy)) continue
      this.spawn(weapon.raise[0], side, sx, sy, -1, MAX_LEVEL - 1)
      own.stats.made++
      this.note('raise', sx, sy, side)
    }
  }

  private troops() {
    const { x, y, px, py, side: sides, type: types } = this
    for(let i=0;i<this.top;i++) {
      const c=this.company[i]
      if(c && c.index!==this.ticks)this.guide(c)
    }
    const blue = this.assault(0), red = this.assault(1)
    const buildings = this.structs.filter(s => !s.wall)
    const targets: [Struct[], Struct[]] = [this.structs.filter(s => s.side === 1), this.structs.filter(s => s.side === 0)]
    const byId = new Map(this.structs.map(s => [s.id, s]))
    for (let i = 0; i < this.top; i++) {
      if (!this.alive[i]) continue
      const def = UNITS[types[i]], side = sides[i] as Side, own = this.sides[side], air = def.armor === 'air'
      const charging=this.company[i]?.maneuver===5
      if(charging && this.rushing[i]>.10 && this.time>=this.flung[i] && this.time>=this.slow[i]) {
        const c=this.company[i]!
        const forward=(x[i]-px[i])*c.dx+(y[i]-py[i])*c.dy
        this.runUp[i]=Math.max(0,this.runUp[i]+Math.min(.72,forward))
      }else this.runUp[i]=0
      px[i] = x[i]; py[i] = y[i]
      const brood = this.brood[i], perk = this.broods[brood]
      const range = def.range > 3 ? def.range * this.rangeMod * own.mods.reach * (1 + perk.reach) : def.range
      if (this.time < this.burning[i]) this.hurt(i, this.burnBy[i] * STEP)
      if (brood) {
        if (perk.regen) this.hp[i] = Math.min(this.max[i], this.hp[i] + this.max[i] * perk.regen * STEP)
        if (perk.again && !this.primed[i] && def.charge && this.time > this.readyAt[i]) this.primed[i] = 1
        if (perk.shelter && !def.heal && !def.aura && (this.ticks + i) % 8 === 0) this.shelter(i, perk.shelter, PERK.shelter)
      }
      const c=this.company[i], wheel=c && (c.maneuver===1||c.maneuver===2)
      const rally=c?.maneuver===4
      this.regroup[i]=rally?1:0
      this.flank[i]=wheel?c.wing:0
      let foe = this.target[i], struct = this.mark[i] >= 0 ? byId.get(this.mark[i]) : undefined
      if (foe >= 0 && (!this.alive[foe] || this.gen[foe] !== this.tgen[i])) foe = this.target[i] = -1
      if(wheel && foe>=0 && (x[foe]-x[i])**2+(y[foe]-y[i])**2>1.48)foe=this.target[i]=-1
      if (struct && !struct.alive) struct = undefined
      if (!struct) this.mark[i] = -1
      if(rally || c?.waiting){foe=this.target[i]=this.mark[i]=-1;struct=undefined}
      else if ((this.ticks + i) % 7 === 0 || (foe < 0 && !struct && (this.ticks + i) % 3 === 0)) {
        if (this.commit[i] <= this.time) {
          struct = undefined; this.mark[i] = -1
          foe = -1
          if (def.siege || air) struct = this.nearestStruct(i, targets[side], air ? 7 : 9, air)
          if (!struct) {
            foe = this.nearestFoe(i, wheel ? (this.drilled && c.maneuver===2?.79:1.16) : charging && this.runUp[i]<2.1 ? 1.05 : def.siege ? 2 : Math.max(5, range + 1.5), air, range)
            if (foe < 0 && !wheel && !charging && !def.siege && !air) struct = this.nearestStruct(i, targets[side], Math.max(4.2, range), false)
          }
          this.target[i] = foe
          if (foe >= 0) this.tgen[i] = this.gen[foe]
          if (struct) this.mark[i] = struct.id
        }
      }
      let speed = def.speed * own.mods.speed * (air ? 1 : this.speedMod)
      let rate = own.mods.damage * PACE
      // The rear ranks lend weight to a press. This is local and disappears
      // as soon as the column splits. Only units in reach deliver a blow.
      const behind=Math.floor(y[i]/CELL)*GW+Math.max(0,Math.min(GW-1,Math.floor((x[i]+(side?1.8:-1.8))/CELL)))
      const support=Math.min(1,Math.max(0,(this.crowd[side][behind]-1.8)*.31))
      if(!air)rate*=1+support*(def.siege?1.45:range>3?.24:.66)
      const column = (side ? red : blue)?.lane === this.lane[i]
      if (column) { speed *= 1.18; rate *= 1.25 }
      if (this.time < own.rageUntil) { rate *= 1 + own.rageBy; speed *= 1 + own.rushBy }
      if (brood) { speed *= 1 + perk.speed; rate *= 1 + perk.damage; if (perk.rage) rate *= 1 + perk.rage * (1 - Math.max(0, this.hp[i]) / this.max[i]) }
      if (this.time < this.drum[i]) { rate *= 1.4 + this.drumBy[i]; speed *= 1 + this.driveBy[i] }
      if (own.mods.home && (side ? x[i] > W / 2 : x[i] < W / 2)) rate *= 1 + own.mods.home
      if (this.time < this.slow[i]) { speed *= 1 - this.slowBy[i]; rate *= .8 }

      const run=c && !rally && (wheel || charging || c.contact>=this.ticks || c.maneuver===3&&this.ticks<c.end || foe>=0) &&
        !this.fighting[i] && !air && !this.yieldTime[i] && this.time>=this.slow[i] && this.time>=this.flung[i] && (c.drill==='wedge'||c.drill==='line')
      this.rushing[i]=run?Math.min(1,this.rushing[i]+.155):Math.max(0,this.rushing[i]-.24)
      if(this.rushing[i]>.78)this.momentum[i]=5
      else if(this.momentum[i])this.momentum[i]--
      speed*=1+this.rushing[i]*(mounted(def)?.41:.19)
      let vx = 0, vy = 0, fighting = 0
      const flung = this.time < this.flung[i]
      if (flung) { vx = this.throwX[i]; vy = this.throwY[i] }
      else if (c?.waiting) {
        this.heading[i]=side?Math.PI:0
        if(c.musterX!==undefined) {
          const gap=c.musterX-(side?W-x[i]:x[i])-this.depth[i]*.65
          if(gap>.08)vx=(side?-1:1)*Math.min(1.12,gap*1.7)
        }
      }
      else if (rally) {
        const dx=c.rallyX-(side?-1:1)*this.depth[i]*.66-x[i],dy=c.rallyY+this.file[i]*(c.shoulder ? .34 : .79)-y[i]
        const pace=Math.min(5.4,speed*1.21/(Math.hypot(dx,dy)||1))
        if(dx*dx+dy*dy>.045){vx=dx*pace;vy=dy*pace}
        else this.heading[i]=side?Math.PI:0
      } else if (foe >= 0) {
        const dx = x[foe] - x[i], dy = y[foe] - y[i], d = Math.hypot(dx, dy) || .01, reach = range + def.r + UNITS[types[foe]].r
        this.heading[i] = Math.atan2(dy, dx)
        if (d <= reach) {
          fighting = 1
          if (def.suicide) { this.hp[i] = 0; continue }
          if (this.primed[i]) {this.slam(i, foe, rate);if(!perk.again)this.readyAt[i]=Infinity}
          else if(charging && this.lastRound[i]!==this.company[i]!.rounds && this.momentum[i] && this.runUp[i]>=2.1 && mounted(def)) {
            const veteran=this.rank[i]>=def.charge!.level
            this.slam(i,foe,rate*(veteran?.82:.38),veteran?.9:.55)
            this.runUp[i]=0
          }
          else if(this.momentum[i] && mounted(def) && !this.readyAt[i]) {
            // A long run-up earns a lesser impact for unpromoted riders.
            this.slam(i,foe,rate*.36,.48)
            this.readyAt[i]=Infinity
          }
          this.rushing[i]=0;this.momentum[i]=0
          if (brood) this.afflict(i, foe)
          if (range > 3) {
            if (this.releases(i)) this.shoot(i, x[foe], y[foe], foe, this.edge(i,foe,def.dps*rate)*10*STEP*(UNITS[types[foe]].cover ?? 1))
          } else if (def.splash) {
            if (this.contact(i,true)) this.cleave(i, x[foe], y[foe], def.splash * (1 + perk.area), def.dps * .5 * rate)
          } else {
            if (this.contact(i,false)) this.recoil(i, this.hurt(foe, this.edge(i,foe,def.dps*rate)*10*STEP), foe, true)
            // Blows that sweep are dealt out four times a second.
            if (perk.sweep && (this.ticks + i) % 8 === 0) this.around(1 - side, x[foe], y[foe], PERK.sweep, j => { if (j !== foe) this.hurt(j, this.edge(i, j, def.dps * rate) * perk.sweep * 8 * STEP) })
          }
          if (range > 3) {
            if (d < range * .54) { vx = -dx / d * speed * .5; vy = -dy / d * speed * .5 }
            else if(c?.bound && d>range*.84 && !this.releases(i)){
              vx=dx/d*speed*.49;vy=dy/d*speed*.49;fighting=0
            }
          }
        } else { vx = dx / d * speed; vy = dy / d * speed }
      } else if (struct) {
        const d = this.gap(struct, x[i], y[i])
        const dx = struct.x - x[i]
        // Spread blows across the face of a gate instead of steering at the hinge.
        const half=struct.wall?Math.max(0,Math.abs(struct.wall.by-struct.wall.ay)*.5-.45):0
        const dy = struct.y - y[i]+Math.max(-half,Math.min(half,y[i]-struct.y)), far = Math.hypot(dx, dy) || .01
        this.heading[i] = Math.atan2(dy, dx)
        if (d <= range + def.r + .35) {
          fighting = 1
          if (def.suicide) { this.hp[i] = 0; this.batter(struct, def.blast![0] * 1.3 * own.mods.blast * own.mods.damage * (1 + perk.damage) * (1 + perk.siege)); continue }
          const damage = def.dps * rate * (1+support*.9) * own.mods.siege * (1 + perk.siege) * (def.vs?.building ?? 1) * STEP * (column ? 1.6 : 1)
          if (range > 3) {
            if (this.releases(i)) this.shoot(i,struct.x,struct.y,-1,damage*10,struct)
          } else if (this.contact(i,!!def.splash)) this.batter(struct, damage * (def.splash ? 8 : 10))
          if (perk.snag && !struct.wall && struct.kind !== 'core') { struct.snagBy = this.time < struct.snagUntil ? Math.max(struct.snagBy, perk.snag) : perk.snag; struct.snagUntil = this.time + 1.5 }
        } else if (air || struct.wall || this.commit[i] <= this.time) { vx = dx / far * speed; vy = dy / far * speed }
      } else if (air) {
        // Straight over everything to the closest building behind the line.
        const goal = this.nearestStruct(i, targets[side], 200, true) ?? this.sides[1 - side].core
        const dx = goal.x - x[i], dy = goal.y - y[i], d = Math.hypot(dx, dy) || 1
        vx = dx / d * speed; vy = dy / d * speed
      } else {
        const way = this.roads[side][this.lane[i]], flows = this.flows[side][this.lane[i]]
        let stage = this.stage[i]
        while (stage < way.length && ((x[i] - way[stage][0]) ** 2 + (y[i] - way[stage][1]) ** 2 < 14 || (side ? x[i] < way[stage][0] - 1 : x[i] > way[stage][0] + 1))) stage++
        this.stage[i] = stage
        const flow = flows[stage], cell = (Math.min(H - 1, Math.floor(y[i])) * W + Math.min(W - 1, Math.floor(x[i]))) * 2
        vx = flow[cell] * speed; vy = flow[cell+1] * speed
        if(c && (c.dx || c.dy)) {
          speed*=c.pace
          if(this.config.fieldReserves){vx*=c.pace;vy*=c.pace}
          let depth=this.depth[i],file=this.file[i]*c.spread
          if(c.fold){
            file+=(this.deckFile[i]-file)*c.fold
            depth+=(this.deckDepth[i]-depth)*c.fold
          }
          const ox=c.x-(side?-1:1)*depth-x[i], oy=c.y+file-y[i]
          // An isolated soldier rejoins by following the local flow around
          // obstacles. No lateral teleport and no reverse pull into a choke.
          const drift=ox*ox+oy*oy, together=drift<17 && !this.blocked(side,x[i]+c.dx*.86,y[i]+c.dy*.86)
          if(together){
            const spring=1.47
            const ax=c.dx*speed+ox*spring,ay=c.dy*speed+oy*spring
            const k=Math.min(1,speed*1.16/(Math.hypot(ax,ay)||1))
            vx=ax*k;vy=ay*k
          }
        }
      }
      if(c?.cover && !fighting && !flung && !rally && !wheel && !charging){
        vx*=.9;vy*=.9
      }
      if(!air && !flung && !fighting && !rally && !charging && !wheel && !c?.waiting) {
        // Slip out of a blocked file toward its quieter shoulder, maintaining
        // the choice for half a second rather than alternating every frame.
        if(!this.evade[i] && this.stalled[i]>=5) {
          let choice=0,best=Infinity
          for(let a=-1;a<=1;a+=2) {
            const sy=y[i]+a*1.35
            if(this.blocked(side,x[i],sy)||this.blocked(side,x[i],y[i]+a*.6))continue
            const gx=Math.floor(x[i]/CELL),gy=Math.floor((y[i]+2.7*a)/CELL)
            const score=(gy<0||gy>=GH?50:this.crowd[side][gy*GW+gx])+(a*vy<0?.85:0)+
              (a*this.file[i]<0?.35:0)+(this.blocked(side,x[i]+(side?-1:1),sy)?1.2:0)
            if(score<best){best=score;choice=a}
          }
          this.evade[i]=choice*8
        }
        if(this.evade[i]){
          const dir=Math.sign(this.evade[i])
          this.evade[i]-=dir
          vx*=.4;vy=speed*.86*dir
        }
      }
      // Regulate the ranks still approaching a busy door. A soldier who
      // has entered keeps moving even if the company anchor is far behind.
      const opening=this.config.rightOfWay && !air?openingAt(this.crossings,x[i],y[i]):undefined
      this.tight[i]=opening?1:0
      const passage=!flung && !fighting && !charging && !wheel && !c?.waiting?opening:undefined
      const dir=side?-1:1
      // Only redirect a stalled file on the outer bank. Pulling every
      // moving soldier toward the centre would collapse adjacent files.
      if(this.config.pairedFronts && passage && !passage.gate && passage.width<5 && !rally && !c?.detour){
        const edge=y[i]-passage.y,entry=(passage.x-x[i])*dir-passage.half
        const miss=Math.abs(edge)-passage.width*.5+.25
        if(entry> -1.6 && entry<5 && miss>0 && this.stalled[i]>=2){
          const turn=-Math.sign(edge)
          if(!this.blocked(side,x[i],y[i]+turn*.55)){
            this.evade[i]=0
            vy=turn*speed*.84
            vx=dir*speed*.48
          }
        }
      }
      if(passage && !rally && vx*dir>0){
        const toEntry=(passage.x-x[i])*dir-passage.half
        const pressure=(passage.inside[side]+passage.inside[1-side]*.6)/(passage.width*(passage.half*2+3))
        if(toEntry>.6 && pressure>.72){
          const ease=Math.min(1,(toEntry-.6)*.55,(10-toEntry)*.4,(pressure-.72)*1.45)
          vx-=dir*ease*Math.max(0,vx*dir-.96)
        }
        if(passage.returning?.[side] && Math.abs(x[i]-passage.x)<passage.half+4){
          const edge=outside(passage), offset=edge*(y[i]-passage.y)
          if(offset>passage.width*.5-2.2 && !this.blocked(side,x[i],y[i]-edge*.7)){
            vy=-edge*Math.min(speed*.66,Math.max(.55,offset-passage.width*.5+2.4)*1.8)
            if(c)c.passing=true
          }
        }
      }
      if (vx || vy) { if (!fighting && !flung) this.heading[i] = Math.atan2(vy, vx) }
      this.fighting[i] = fighting
      if (def.heal || def.aura) this.support(i, (def.heal ?? 0) * (1 + perk.heal), !!def.aura, perk)

      // Everyone needs elbow room.
      let sx = 0, sy = 0, near = 0, brake = 1
      let giveWay=0
      const fx = Math.floor(x[i]), fy = Math.floor(y[i])
      for (let cy = Math.max(0, fy - 1); cy <= Math.min(H - 1, fy + 1) && near < 9; cy++) {
        for (let cx = Math.max(0, fx - 1); cx <= Math.min(W - 1, fx + 1) && near < 9; cx++) {
          for (let j = this.fine[cy * W + cx]; j >= 0 && near < 9; j = this.fineNext[j]) {
            if (j === i || !this.alive[j]) continue
            const other = UNITS[types[j]]
            if ((other.armor === 'air') !== air) continue
            const dx=x[i]-x[j],dy=y[i]-y[j],d2=dx*dx+dy*dy
            const gap=air?def.r+other.r:Math.min(1.55,def.r+other.r+.22-support*.105)
            // Look one body length ahead. Both files turn, but only the
            // approaching file gives up speed. Never pull a melee out of combat.
            if(passage && !giveWay && sides[j]===side && d2<2.56 && Math.abs(dy)<1.08 &&
                (rally?dx:-dx)*dir>0 && (this.company[j]?.maneuver===4)!==rally){
              const edge=(rally?c?.shoulder:this.company[j]?.shoulder)||outside(passage)
              const turn=rally?edge:-edge
              if(!this.blocked(side,x[i],y[i]+turn*.64))giveWay=turn
            }
            // Yield to the rank ahead. A blocked column slows and spreads,
            // instead of continuing to add its full velocity to a stationary line.
            if(!air && !flung && !fighting && sides[j]===side && d2<(gap+.19)**2) {
              const approach=-(dx*vx+dy*vy)
              if(approach>0 && approach*approach>d2*speed*speed*.52) {
                const follow=Math.min(1,Math.max(0,this.advance[j]/speed))
                const allowance=Math.max(.44,Math.min(1,follow*.97+(Math.sqrt(d2)-gap+.14)*3.15))
                brake=Math.min(brake,allowance)
              }
            }
            if (d2 >= gap * gap) continue
            near++
            const d = Math.sqrt(d2) || .01, push = (gap - d) / d * (other.r / gap)
            // Two bodies on the same spot part by index instead of by chance.
            sx += (d2 > 1e-6 ? dx : i > j ? .01 : -.01) * push; sy += (d2 > 1e-6 ? dy : (i & 1) ? .01 : -.01) * push
          }
        }
      }
      if(giveWay && (!rally || Math.abs(c.rallyX-x[i])>1.6)){
        if(c)c.passing=true
        // Share one stride between lateral clearance and forward progress.
        if(this.config.jointAdvance && !rally){
          const stride=Math.max(0,vx*dir)
          const sidestep=Math.min(speed*.74,Math.max(.8,stride*.78))
          vx=dir*Math.min(stride,Math.sqrt(Math.max(0,speed*speed-sidestep*sidestep)))
          vy=giveWay*sidestep
        }else{
          if(!rally)vx*=.25
          vy=giveWay*speed*.74
        }
        brake=Math.max(brake,.76)
        this.heading[i]=Math.atan2(vy,vx)
      }else if(near>2 && brake<.6 && !fighting && !flung && !air) {
        const edge=Math.sign(sy||this.file[i]||1)
        vy+=speed*.57*edge
      }
      if(brake<.48)this.yieldTime[i]=3
      else if(this.yieldTime[i])this.yieldTime[i]--
      vx*=brake;vy*=brake
      const limit = .21, sd = Math.hypot(sx, sy)
      if (sd > limit) { sx *= limit / sd; sy *= limit / sd }
      let nx = x[i] + vx * STEP + sx, ny = y[i] + vy * STEP + sy
      if (!air) {
        for (const s of buildings) {
          const dx = nx - s.x, dy = ny - s.y, gap = (s.kind === 'core' ? 3 : 1.7) + def.r * .6
          if (Math.abs(dx) > gap || Math.abs(dy) > gap) continue
          const d = Math.hypot(dx, dy)
          if (d < gap && d > .01) {
            // Slide around the corner that leads onwards.
            nx = s.x + dx / d * gap; ny = s.y + dy / d * gap
            const turn = (vx * -dy + vy * dx) >= 0 ? 1 : -1
            nx += -dy / d * turn * speed * STEP * .7; ny += dx / d * turn * speed * STEP * .7
          }
        }
        if (this.blocked(side, nx, ny)) {
          const c = Math.max(0, Math.min(H - 1, Math.floor(ny))) * W + Math.max(0, Math.min(W - 1, Math.floor(nx)))
          const wall = this.wallAt[c] >= 0 ? byId.get(this.wallAt[c]) : undefined
          if (wall?.alive && !fighting && !flung) {
            if (side === 0) { this.mark[i] = wall.id; this.target[i] = -1; this.commit[i] = this.time + 1.2 }
            // Defenders cannot climb their own wall; they walk round to a gate.
            else if (this.commit[i] <= this.time) { this.target[i] = -1; this.mark[i] = -1; this.commit[i] = this.time + 1.5 }
          }
          if (!this.blocked(side, nx, y[i])) ny = y[i]
          else if (!this.blocked(side, x[i], ny)) nx = x[i]
          else if (this.blocked(side, x[i], y[i])) [nx, ny] = this.unstick(side, x[i], y[i])
          else { nx = x[i]; ny = y[i] }
        }
      } else { nx = Math.max(.5, Math.min(W - .5, nx)); ny = Math.max(.5, Math.min(H - .5, ny)) }
      x[i] = nx; y[i] = ny
    }
  }
  /** Project overlapping pairs apart after motion. Each unordered pair is
   * visited once. At a river bank transfer the correction to the free body. */
  private separate(reverse=false, local=false) {
    const {fine,fineNext,x,y,side,type}=this
    fine.fill(-1)
    for(let n=0;n<this.top;n++) {
      const i=reverse?this.top-n-1:n
      if((local && !this.tight[i]) || !this.alive[i] || UNITS[type[i]].armor==='air')continue
      const fx=Math.floor(x[i]),fy=Math.floor(y[i]),r=UNITS[type[i]].r
      for(let cy=Math.max(0,fy-1);cy<=Math.min(H-1,fy+1);cy++)for(let cx=Math.max(0,fx-1);cx<=Math.min(W-1,fx+1);cx++) {
        for(let j=fine[cy*W+cx];j>=0;j=fineNext[j]) {
          let dx=x[i]-x[j],dy=y[i]-y[j]
          const d2=dx*dx+dy*dy
          if(d2>2.1)continue
          const other=UNITS[type[j]].r
          const min=Math.min(1.44,r+other+(this.tight[i] || this.tight[j] ? .11 : .07))
          if(d2>=min*min)continue
          const d=Math.sqrt(d2)||.001
          if(!d2){ dx=i&1?.001:-.001;dy=j&1?.001:-.001 }
          const impulse=Math.min(.32,(min-d)*(this.tight[i] && this.tight[j] ? 1.25 : 1))/d
          dx*=impulse;dy*=impulse
          const wi=(this.fighting[i]?1.65:1)*r, wj=(this.fighting[j]?1.65:1)*other
          let a=wj/(wi+wj),b=1-a
          if(this.blocked(side[i],x[i]+a*dx,y[i]+a*dy)){a=0;b=1}
          if(this.blocked(side[j],x[j]-b*dx,y[j]-b*dy)){
            b=0
            if(a&&!this.blocked(side[i],x[i]+dx,y[i]+dy))a=1
          }
          x[i]+=a*dx;y[i]+=a*dy;x[j]-=b*dx;y[j]-=b*dy
        }
      }
      const k=Math.floor(y[i])*W+Math.floor(x[i])
      fineNext[i]=fine[k];fine[k]=i
    }
  }
  private blocked(side: number, x: number, y: number) {
    return x < .4 || y < .4 || x >= W - .4 || y >= H - .4 || this.stop[side][Math.floor(y) * W + Math.floor(x)] === 1
  }
  private unstick(side: number, x: number, y: number): [number, number] {
    for (let r = .7; r < 6; r += .7) for (let a = 0; a < 8; a++) {
      const nx = x + Math.cos(a * Math.PI / 4) * r, ny = y + Math.sin(a * Math.PI / 4) * r
      if (this.passable(side, nx, ny)) return [x + (nx - x) * Math.min(1, .5 / r), y + (ny - y) * Math.min(1, .5 / r)]
    }
    return [x, y]
  }
  private contact(i:number, heavy:boolean) {
    const phase=meleePhase(this.time,i,heavy)-.51+1e-8
    return Math.floor(phase)>Math.floor(phase-1/(heavy?8:10))
  }
  archeryPhase(i:number,elapsed=0) { return (this.ticks+this.volley[i]+elapsed)/10 }
  private releases(i:number) { return (this.ticks+this.volley[i])%10===0 }
  private shoot(i:number,tx:number,ty:number,foe:number,damage:number,structure?:Struct) {
    const scale=this.config.metresPerCell??2
    const at=this.ticks+arrowTicks((tx-this.x[i])*scale,(ty-this.y[i])*scale)
    this.arrows.push({at,from:i,generation:this.gen[i],foe,targetGen:structure ? 0 : this.gen[foe],damage,structure})
    this.note('shot', this.x[i], this.y[i], this.side[i], tx, ty, '', this.type[i])
  }
  /** An arrow survives its archer. Recycled array slots never inherit damage or life steal. */
  private landArrows() {
    let keep=0
    for(const arrow of this.arrows) {
      if (arrow.at>this.ticks) { this.arrows[keep++]=arrow;continue }
      const {structure,foe,from,damage}=arrow
      if(structure) {
        if(structure.alive)this.batter(structure,damage)
      } else if(this.alive[foe] && this.gen[foe]===arrow.targetGen) {
        const dealt=this.hurt(foe,damage)
        if(this.alive[from] && this.gen[from]===arrow.generation)this.recoil(from,dealt,foe,false)
      }
    }
    this.arrows.length=keep
  }
  private cleave(i: number, x: number, y: number, r: number, damage: number) {
    const head = this.heads[1 - this.side[i]]
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(GW - 1, Math.floor((x + r) / CELL))
    const y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(GH - 1, Math.floor((y + r) / CELL))
    let hits = 0
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let j = head[cy * GW + cx]; j >= 0; j = this.next[j]) {
      if (!this.alive[j] || hits > 11) continue
      if (Math.hypot(this.x[j] - x, this.y[j] - y) > r) continue
      hits++
      this.recoil(i, this.hurt(j, this.edge(i, j, damage)), j, true)
    }
  }
  private shelter(i: number, by: number, reach: number) {
    this.around(this.side[i], this.x[i], this.y[i], reach, j => {
      if (j === i) return
      this.shelterBy[j] = this.time < this.sheltered[j] ? Math.max(this.shelterBy[j], by) : by
      this.sheltered[j] = this.time + .8
    })
  }
  private support(i: number, heal: number, aura: boolean, perk: Perk) {
    if ((this.ticks + i) % 8) return
    if (perk.shelter) this.shelter(i, perk.shelter, 5)
    const head = this.heads[this.side[i]], gx = Math.floor(this.x[i] / CELL), gy = Math.floor(this.y[i] / CELL)
    let left = 6
    for (let cy = Math.max(0, gy - 2); cy <= Math.min(GH - 1, gy + 2); cy++) for (let cx = Math.max(0, gx - 2); cx <= Math.min(GW - 1, gx + 2); cx++) {
      for (let j = head[cy * GW + cx]; j >= 0; j = this.next[j]) {
        if (!this.alive[j] || Math.hypot(this.x[j] - this.x[i], this.y[j] - this.y[i]) > 5) continue
        if (aura) {
          const on = this.time < this.drum[j]
          this.drumBy[j] = on ? Math.max(this.drumBy[j], perk.aura) : perk.aura; this.driveBy[j] = on ? Math.max(this.driveBy[j], perk.drive) : perk.drive
          this.drum[j] = this.time + .8
        }
        if (heal && left > 0 && this.hp[j] < this.max[j] * .92) {
          this.hp[j] = Math.min(this.max[j], this.hp[j] + heal * 8 * STEP / 6 * 1.6); left--
          if (left === 5) this.note('heal', this.x[j], this.y[j], this.side[i])
        }
      }
    }
  }
  private nearestStruct(i: number, list: readonly Struct[], reach: number, noWalls: boolean) {
    let best: Struct | undefined, near = reach
    for (const s of list) {
      // Plain wall is only worth a blow when it stands in the way; a gate always is.
      if (!s.alive || s.kind === 'wall' || (noWalls && s.wall)) continue
      const d = this.gap(s, this.x[i], this.y[i])
      if (d < near) { near = d; best = s }
    }
    return best
  }
  private nearestFoe(i: number, sight: number, air: boolean, range: number) {
    const head = this.heads[1 - this.side[i]], x = this.x[i], y = this.y[i]
    const gx = Math.floor(x / CELL), gy = Math.floor(y / CELL), rings = Math.ceil(sight / CELL)
    let best = -1, near = sight * sight
    for (let ring = 0; ring <= rings; ring++) {
      // Anything in a closer ring beats what a farther one could offer.
      if (best >= 0 && near < ((ring - 1) * CELL) ** 2) break
      for (let cy = Math.max(0, gy - ring); cy <= Math.min(GH - 1, gy + ring); cy++) {
        const edge = Math.abs(cy - gy) === ring
        for (let cx = gx - ring; cx <= gx + ring; cx += edge ? 1 : ring * 2 || 1) {
          if (cx < 0 || cx >= GW) continue
          for (let j = head[cy * GW + cx]; j >= 0; j = this.next[j]) {
            if (!this.alive[j]) continue
            const d = (this.x[j] - x) ** 2 + (this.y[j] - y) ** 2
            if (d >= near) continue
            const flier = UNITS[this.type[j]].armor === 'air'
            // Fliers only fight fliers on the way; swordsmen only swat at what is within reach.
            if (air ? !flier : flier && range < 3 && d > 2.2) continue
            // Engage opposite files rather than all converging on one shield.
            const score=range>3 ? d : d+.29*(this.y[j]-y)**2
            if(score>=near)continue
            near=score;best=j
          }
        }
      }
    }
    return best
  }
  /** Both sides drain at once, so the fallen are only cleared after everyone has struck. */
  private sweep() {
    for (let i = 0; i < this.top; i++) if (this.alive[i] && this.hp[i] <= 0) {
      const { rise } = this.broods[this.brood[i]]
      if (rise && !this.risen[i]) {
        this.risen[i] = 1; this.hp[i] = this.max[i] * Math.min(1, rise)
        this.note('rise', this.x[i], this.y[i], this.side[i])
      } else this.slay(i, true)
    }
    while (this.top > 0 && !this.alive[this.top - 1]) this.top--
    if (this.free.length) this.free = this.free.filter(i => i < this.top)
  }
}
