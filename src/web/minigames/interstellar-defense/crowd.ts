// Everybody on the battlefield as a body with weight. Whoever is struck is pushed, loses his footing, falls over or flies,
// knocks down the people he lands on, slams into rocks, slides, gets up again, or goes over the brink into space.
// What they do with their weapons is in `fight.ts`, what flies through the air in `shots.ts`, special abilities in `skills.ts`.
import { biteOf, GEAR_DAMAGE, GEAR_HP, GEAR_WORTH, HEIGHT, IS_AIR, IS_GIANT, IS_WHEELED, LEANS, likeOf, MASS, RADIUS, SPEED, STRIKES, STRUCK, unitIndex, UNITS } from './content'
import { beats } from './counters'
import type { Battle } from './engine'
import { H, W, wallsOf } from './maps'
import { NEUTRAL, type Owner, type Side, type Weapon } from './types'
import { hyp } from './vec'
import { CRASHING, PLAINLY, type Mending } from './witness'

export const STEP = 1 / 30
/** Soldiers of one army at a time, and bodies of any kind. */
export const SIDE_CAP = 560, CAPACITY = 2400
/** What somebody is there for: the main army, waiting at home, storming a place, guarding it, coming out of it, moving in. */
export const FRONT = 0, MUSTER = 1, RAID = 2, GUARD = 3, HOLD = 4, RELIEF = 5, ESCORT = 6
/** What somebody's body is doing. */
export const STAND = 0, STAGGER = 1, FLY = 2, DOWN = 3, RISE = 4, LEAP = 5, RUSH = 6, HELD = 7, PLUNGE = 8, STUN = 9, DIG = 10
/** What `alive` says: nobody, a living one, a body or a wreck that is still lying around. */
export const LIVING = 1, FALLEN = 2
export const GRAVITY = 17, CRUISE = 7.4
/** Sudden change of speed in metres a second that makes somebody sway, topple, and leave the ground. */
export const SWAY = 2.1, TOPPLE = 3.9, LAUNCH = 5.4
/** Nobody is thrown faster than this. */
const FASTEST = 15
/** How fast a shove dies down on one's feet (share per second) and on one's back (metres a second, every second). */
const SLIDE = 3.6, SCRAPE = 6.5
/** Seconds on the ground, to get up, and of firm footing afterwards. Whoever has been off his feet for `MERCY` seconds is hardly moved any more. */
const LIE = .75, GET_UP = .65, FIRM = 1.4, MERCY = 2.6
/** A shield in the hand: how long until it recovers. */
const GUARD_REST = 3.5, GUARD_BACK = .13, GUARD_BROKEN = 6.5
/** The same for shields of energy. */
const HALO_REST = 4.5, HALO_BACK = .17
/** Whoever has been marked takes this much more harm from everybody. */
const MARKED = 1.2
/** What a radar is worth to those who shoot: a side that has looked at the enemy knows his weak points, so whoever beats somebody
 * hits him this much harder, and the kind of enemy the radar has locked on to is hit harder by everybody. */
export const WEAK = 1.15, QUARRY = 1.2
/** How long the fallen and big wrecks lie around, in seconds. */
export const LITTER = 4.5, WRECK = 15
export const CELL = 2.5, GW = Math.ceil(W / CELL), GH = Math.ceil(H / CELL), CELLS = GW * GH
/** The country next to a base in which its towers and tactics still see enemies. */
export const YARD = 44

// ---- what the picture and the sound hear about -------------------------------------------------
/** Short events with a place and a direction, in a ring. The rules never read them. */
export const HIT = 1, BLAST = 2, THUD = 3, SLAM = 4, LAUNCHED = 5, DEATH = 6, MUZZLE = 7, HALO_BREAK = 8, PULSE = 9, QUAKE = 10, LEAPT = 11, RUSHED = 12, GRABBED = 13, HURLED = 14, DEFLECTED = 15,
  WAVE = 16, HOOKED = 17, VORTEX = 18, RICOCHET = 19, SWUNG = 20, DOME_HIT = 21, DOME_BREAK = 22, OVER_BRINK = 23, GUARD_BREAK = 24, HEAL = 25, CRASH = 26, SPAWNED = 27, FIZZLE = 28, REBOUND = 29,
  DIVED = 30, SURFACED = 31, MENDED = 32, REVIVED = 33, SPLIT = 34, HACKED = 35, CLOAKED = 36, REVEALED = 37, STASIS = 38, PILLAR = 39, WITHERED = 43, PRICKED = 44, SET_UP = 45
/** What a blow met: a body, its shield of energy, the shield in its hand, a building, the ground or a rock. */
export const FLESH = 1, HALO = 2, SHIELD = 3, WALL = 4, GROUND = 5, NOTHING = 0
/** Added to what a hit has met: somebody was hit by the kind of soldier he fears, and it went for the weak point the radar has shown. */
export const KEEN = 8, BARED = 16
/** What is written down of every event: kind, x, y, z, direction x and y, size, side, arm, type, detail, number. */
export const EVENT_FIELDS = 12, EVENTS = 4096

const TURN = [9, 7, 4, 2] as const
/** How quickly a kind of unit turns around and gains speed; both suffer from weight. */
const AGILITY = Float32Array.from(UNITS, u => u.giant ? TURN[3] : u.mass > 6 ? TURN[2] : u.mass > 1.5 ? TURN[1] : TURN[0])
const PULL = Float32Array.from(UNITS, u => u.giant ? 4 : u.mass > 6 ? 7 : u.armor === 'air' ? 9 : 20)
const GUARD_POINTS = Float32Array.from(UNITS, u => u.guard?.points ?? 0), GUARD_COS = Float32Array.from(UNITS, u => u.guard ? Math.cos(u.guard.arc / 2) : 2)
const SOFT = Float32Array.from(UNITS, u => u.soft ?? 1)

const f32 = () => new Float32Array(CAPACITY), u8 = () => new Uint8Array(CAPACITY)
export class Crowd {
  static readonly fixed = ['wall', 'log']
  top = 0
  readonly alive = u8(); readonly gen = new Uint16Array(CAPACITY)
  readonly type = u8(); readonly side = u8()
  /** Gear, from 0 to 3: the level of the camp somebody comes from, less one. */
  readonly rank = u8()
  // ---- body: where it is and was, its own steps and what others have done to it
  readonly x = f32(); readonly y = f32(); readonly z = f32(); readonly px = f32(); readonly py = f32(); readonly pz = f32()
  readonly vx = f32(); readonly vy = f32(); readonly kx = f32(); readonly ky = f32(); readonly vz = f32()
  /** Where the feet and the shoulders point. */
  readonly heading = f32(); readonly face = f32()
  /** Vehicles and giants that stand with their backs to where they want to go and turn on the spot. Without this they turn back towards what they face and may never start. */
  private readonly pivot = u8()
  /** Which way round a building somebody goes who has found rock on the other side, and until when. */
  private readonly round = u8(); private readonly roundTill = f32()
  readonly act = u8(); readonly actAt = f32(); readonly actFor = f32()
  /** How badly the balance has suffered lately. */
  readonly shock = f32()
  private readonly firm = f32(); private readonly offFeet = f32()
  /** Who has been bumped into last on this flight, how often a body has touched the ground, how fast it tumbles. */
  private readonly bumped = new Int32Array(CAPACITY); private readonly bounces = u8(); readonly whirl = f32()
  /** Fliers that have been shot down and have hit the ground. They go up in flames once and are scrap from then on, however often they are thrown about. */
  private readonly scrap = u8()
  /** Direction and strength of the last blow, for the picture. */
  readonly joltX = f32(); readonly joltY = f32(); readonly jolt = f32(); readonly joltAt = f32()
  // ---- health and shields
  readonly hp = f32(); readonly max = f32(); readonly halo = f32(); readonly haloMax = f32(); readonly guard = f32(); readonly guardMax = f32()
  readonly hurtAt = f32(); readonly haloAt = f32(); readonly guardAt = f32(); readonly brokeAt = f32()
  /** Shield bearers next to each other lock their shields. */
  readonly locked = u8()
  readonly slowUntil = f32(); readonly slowBy = f32(); readonly burnUntil = f32(); readonly burnBy = f32(); readonly burnFrom = u8(); readonly venom = u8()
  // ---- orders
  readonly duty = u8(); readonly post = new Int8Array(CAPACITY); readonly crew = new Uint16Array(CAPACITY); readonly special = u8(); readonly lane = u8()
  // ---- fighting, see `fight.ts`
  readonly foe = new Int32Array(CAPACITY); readonly foeGen = new Uint16Array(CAPACITY); readonly mark = new Int32Array(CAPACITY)
  readonly aiming = u8(); readonly cool = f32(); readonly cool2 = f32()
  /** The attack in progress: 0 or 1 plus the number of the weapon; when it began, when it lands, how many shots are left of it, how many there have been. */
  readonly swing = u8(); readonly swingAt = f32(); readonly strikeAt = f32(); readonly left = u8(); readonly turn = u8()
  readonly firedAt = f32(); readonly aimX = f32(); readonly aimY = f32(); readonly aimZ = f32()
  // ---- special abilities, see `skills.ts`
  readonly readyAt = f32(); readonly skillAt = f32(); readonly goalX = f32(); readonly goalY = f32(); readonly tally = u8()
  /** Whoever holds or drags it; whoever it holds. */
  readonly holder = new Int32Array(CAPACITY); readonly held = new Int32Array(CAPACITY)
  /** Who struck it last. */
  readonly by = new Int32Array(CAPACITY); readonly bySide = u8()
  readonly kills = u8()
  /** Nobody aims at whoever is unseen, except for a while after a radar has swept over him; marked ones are hurt more. */
  readonly cloak = u8(); readonly seenUntil = f32(); readonly marked = f32()
  /** When a hatchling withers, or 0; until when somebody fights for the other side, and whom he really belongs to. */
  readonly leash = f32(); readonly turnedUntil = f32(); readonly home = u8()
  /** How far a big gun has been set up, from 0 to 1; until when time stands still for somebody. */
  readonly dug = f32(); readonly frozen = f32()
  private free: number[] = []
  // ---- lookups, rebuilt every step
  /** First living body of each side in a cell, and the next one in the same cell. */
  readonly first = [new Int16Array(CELLS), new Int16Array(CELLS), new Int16Array(CELLS)] as const
  readonly next = new Int16Array(CAPACITY)
  /** Strength per cell of the two armies, without whoever guards a place. */
  readonly weight = [new Float32Array(CELLS), new Float32Array(CELLS)] as const
  /** Big wrecks one has to walk around, and which stop shots. */
  wrecks: number[] = []
  /** Living bodies that are too big for their cell, everybody with a shield in the hand, and whoever lies around. */
  bigs: number[] = []
  bearers: number[] = []
  litter: number[] = []
  /** Where `aside` sends somebody. Hundreds ask for it in every step, so the answer is always written to the same place. */
  private readonly spot = new Float64Array(2)
  readonly wall: Uint8Array
  /** How many of every kind each side has on the field, and which kinds that are. */
  readonly census = [new Uint16Array(UNITS.length), new Uint16Array(UNITS.length), new Uint16Array(UNITS.length)] as const
  private readonly present: [number[], number[], number[]] = [[], [], []]
  /** Events since the battle began; the last few thousand are still there. */
  events = 0
  readonly log = new Float32Array(EVENTS * EVENT_FIELDS)
  /** For the checks: what has happened to bodies so far. */
  readonly feats = { launched: 0, toppled: 0, slammed: 0, bowled: 0, brink: 0, blocked: 0, deflected: 0, rebounds: 0 }

  constructor(readonly battle: Battle) { this.wall = wallsOf(battle.field) }

  note(kind: number, x: number, y: number, z: number, dx: number, dy: number, size: number, side: number, arm = -1, type = -1, a = 0, id = -1) {
    if (!this.battle.drawing) return
    const k = this.events++ % EVENTS * EVENT_FIELDS, { log } = this
    log[k] = kind; log[k + 1] = x; log[k + 2] = y; log[k + 3] = z; log[k + 4] = dx; log[k + 5] = dy; log[k + 6] = size; log[k + 7] = side; log[k + 8] = arm; log[k + 9] = type; log[k + 10] = a; log[k + 11] = id
  }

  // ---- coming and going ------------------------------------------------------------------
  spawn(unit: string | number, side: Owner, x: number, y: number, duty = FRONT, post = -1, crew = 0, special = 0, rank = 0): number {
    const type = typeof unit === 'number' ? unit : unitIndex.get(unit)!, { battle } = this, own = side === NEUTRAL ? null : battle.sides[side]
    const i = this.free.pop() ?? (this.top < CAPACITY ? this.top++ : -1)
    if (i < 0) return -1
    const [ax, ay] = battle.field.ahead[side === 1 ? 1 : 0], { time } = battle
    this.alive[i] = LIVING; this.gen[i]++
    if (side !== NEUTRAL) battle.ledger[side][type * 3]++
    this.type[i] = type; this.side[i] = side; this.rank[i] = rank
    this.x[i] = this.px[i] = x; this.y[i] = this.py[i] = y; this.z[i] = this.pz[i] = IS_AIR[type] ? CRUISE + i % 5 * .4 : 0
    this.heading[i] = this.face[i] = Math.atan2(ay, ax)
    for (const list of [this.vx, this.vy, this.kx, this.ky, this.vz, this.shock, this.whirl, this.jolt, this.slowUntil, this.slowBy, this.burnUntil, this.burnBy, this.actFor, this.goalX, this.goalY, this.leash, this.turnedUntil, this.dug, this.roundTill]) list[i] = 0
    for (const list of [this.act, this.bounces, this.scrap, this.pivot, this.locked, this.venom, this.aiming, this.swing, this.left, this.turn, this.tally, this.kills]) list[i] = 0
    for (const list of [this.hurtAt, this.haloAt, this.guardAt, this.brokeAt, this.firedAt, this.swingAt, this.skillAt, this.joltAt, this.firm, this.offFeet, this.seenUntil, this.marked, this.frozen]) list[i] = -99
    for (const list of [this.foe, this.mark, this.holder, this.held, this.by, this.bumped]) list[i] = -1
    this.actAt[i] = time; this.bySide[i] = NEUTRAL; this.home[i] = side; this.cloak[i] = Number(UNITS[type].skill.kind === 'cloak')
    this.max[i] = this.hp[i] = UNITS[type].hp * GEAR_HP[rank] * (own ? own.mods.hp : 1)
    this.haloMax[i] = this.halo[i] = this.max[i] * (own ? own.mods.shield : 0)
    this.guardMax[i] = this.guard[i] = this.guardFor(i)
    this.duty[i] = duty; this.post[i] = post; this.crew[i] = crew; this.special[i] = special
    this.cool[i] = battle.random() * .6; this.cool2[i] = battle.random() * 2; this.readyAt[i] = time + 1.5 + battle.random() * 3
    this.aimX[i] = x + ax * 9; this.aimY[i] = y + ay * 9; this.aimZ[i] = 1
    this.lane[i] = this.laneAt(x, y)
    if (own) { own.count++; own.power += this.strength(i) }
    battle.skills.forget(i); battle.fight.leave(i)
    this.note(SPAWNED, x, y, this.z[i], ax, ay, RADIUS[type], side, -1, type, duty, i)
    battle.witness?.came(i)
    return i
  }
  /** What the shield in its hand can take, with the drills its side has had. */
  guardFor(i: number) {
    const type = this.type[i], points = GUARD_POINTS[type]
    return points ? points * GEAR_HP[this.rank[i]] * (UNITS[type].skill.amount?.[this.battle.drillOf(this.side[i], type)] ?? 1) * (this.side[i] === NEUTRAL ? 1 : this.battle.sides[this.side[i]].mods.hp) : 0
  }
  /** Who somebody is, for good: the slot alone may soon belong to somebody else. Never 0. */
  idOf(i: number) { return this.gen[i] * CAPACITY + i + 1 }
  /** What somebody counts, with the gear he wears. */
  strength(i: number) { return UNITS[this.type[i]].power * GEAR_WORTH[this.rank[i]] }
  /** How hard its blows throw others. */
  force(i: number) { const side = this.side[i]; return side === NEUTRAL ? 1 : this.battle.sides[side].mods.force }
  /** What its blows are worth: gear, research, places held. */
  might(i: number) { const side = this.side[i]; return GEAR_DAMAGE[this.rank[i]] * (side === NEUTRAL ? 1 : this.battle.sides[side].mods.damage * (1 + this.battle.sides[side].edge)) }
  /** Any lane, or one of the closest road for somebody who is under way already. */
  private laneAt(x: number, y: number) {
    const { field, random } = this.battle, { lanes, way, road, half } = field, c = Math.max(0, Math.min(H - 1, y | 0)) * W + Math.max(0, Math.min(W - 1, x | 0)), dice = random()
    if (half.length < 2 || way[c] < .12 || way[c] > .88) return Math.floor(dice * lanes.length)
    const own = lanes.flatMap((lane, k) => lane.road === road[c] ? [k] : [])
    return own[Math.floor(dice * own.length)]
  }
  /** From now on somebody belongs to the main army. */
  toFront(i: number) { this.duty[i] = FRONT; this.post[i] = -1; this.crew[i] = 0; this.lane[i] = this.laneAt(this.x[i], this.y[i]) }
  /** Somebody changes sides for a while, or goes back to his own. */
  defect(i: number, side: Side, seconds: number, by = -1) {
    const { sides, time } = this.battle, from = this.side[i] as Side, power = this.strength(i)
    if (from === side) return
    sides[from].count--; sides[from].power = sides[from].count ? sides[from].power - power : 0
    sides[side].count++; sides[side].power += power
    this.release(i)
    this.side[i] = side; this.turnedUntil[i] = seconds ? time + seconds : 0; this.foe[i] = this.mark[i] = -1; this.swing[i] = 0; this.special[i] = 0; this.bySide[i] = NEUTRAL; this.by[i] = -1
    this.battle.fight.leave(i); this.toFront(i)
    this.note(HACKED, this.x[i], this.y[i], this.z[i] + HEIGHT[this.type[i]] * .6, 0, 0, RADIUS[this.type[i]], side, -1, this.type[i], seconds, i)
    this.battle.witness?.turned(i, from, side, by, !seconds)
  }
  /** Sets somebody who has fallen back on his feet. */
  raise(i: number, share: number) {
    const own = this.battle.sides[this.side[i] as Side]
    this.alive[i] = LIVING; this.hp[i] = this.max[i] * share; this.halo[i] = this.haloMax[i]; this.guard[i] = this.guardMax[i] * .5
    own.count++; own.power += this.strength(i)
    this.foe[i] = this.mark[i] = this.by[i] = -1; this.burnUntil[i] = this.slowUntil[i] = 0; this.kx[i] = this.ky[i] = this.vz[i] = this.z[i] = 0; this.offFeet[i] = -99
    this.toFront(i); this.enter(i, RISE, GET_UP)
    this.note(REVIVED, this.x[i], this.y[i], 0, 0, 0, RADIUS[this.type[i]], this.side[i], -1, this.type[i], 0, i)
  }
  /** Takes a body off the field without a fight: it goes inside a place. */
  remove(i: number) {
    const side = this.side[i]
    if (this.alive[i] === LIVING && side !== NEUTRAL) { const own = this.battle.sides[side]; own.count--; own.power = own.count ? own.power - this.strength(i) : 0 }
    this.release(i)
    this.alive[i] = 0; this.free.push(i)
  }
  /** Lets go of whoever it holds, and slips out of the grip of whoever holds it. */
  release(i: number) {
    const own = this.held[i], other = this.holder[i]
    if (own >= 0) { this.held[i] = -1; if (this.holder[own] === i) { this.holder[own] = -1; if (this.act[own] === HELD) this.enter(own, FLY, 9) } }
    if (other >= 0) { this.holder[i] = -1; if (this.held[other] === i) this.held[other] = -1 }
  }
  /** The fallen are counted after everybody has moved, so nobody profits from standing early in the list. */
  sweep() {
    const { battle, alive, hp, type, side, act, x, y, kx, ky } = this, { time } = battle
    for (let i = 0; i < this.top; i++) {
      if (alive[i] === LIVING && hp[i] <= 0) {
        const kind = type[i]
        if (side[i] !== NEUTRAL) { const own = battle.sides[side[i]]; own.count--; own.power = own.count ? own.power - this.strength(i) : 0 }
        this.release(i)
        alive[i] = FALLEN; this.swing[i] = 0; this.aiming[i] = 0
        battle.fell(i, UNITS[kind])
        this.note(DEATH, x[i], y[i], this.z[i], this.joltX[i], this.joltY[i], RADIUS[kind], side[i], -1, kind, this.rank[i], i)
        if (act[i] !== FLY && act[i] !== PLUNGE) {
          // Over he goes, away from the blow. Fliers fall out of the sky.
          const speed = hyp(kx[i], ky[i]), least = MASS[kind] < 6 ? 1.7 : .2
          if (speed < least) { const a = this.jolt[i] > .01 ? Math.atan2(this.joltY[i], this.joltX[i]) : this.heading[i] + Math.PI; kx[i] = Math.cos(a) * least; ky[i] = Math.sin(a) * least }
          this.bounces[i] = 0
          this.enter(i, IS_AIR[kind] ? FLY : DOWN, IS_GIANT[kind] ? 1.35 : .4)
        }
        this.actFor[i] = this.actFor[i] || .4
      } else if (alive[i] === FALLEN && time > this.actAt[i] + (this.wreckage(i) ? WRECK : LITTER) && act[i] !== FLY) { alive[i] = 0; this.free.push(i) }
    }
    while (this.top > 0 && !alive[this.top - 1]) this.top--
    if (this.free.length) this.free = this.free.filter(i => i < this.top)
  }
  private wreckage(i: number) { const kind = this.type[i]; return RADIUS[kind] > 1.05 && !IS_AIR[kind] }
  heal(side: number, share: number, shields: boolean, how: Mending) {
    const { witness } = this.battle
    for (let i = 0; i < this.top; i++) if (this.alive[i] === LIVING && this.side[i] === side) { const before = this.hp[i]; this.mend(i, this.max[i] * share, shields); if (witness && this.hp[i] > before) witness.mended(i, this.hp[i] - before, how, -1) }
  }
  mend(i: number, amount: number, shields = false) {
    this.hp[i] = Math.min(this.max[i], this.hp[i] + amount)
    if (shields) { this.halo[i] = this.haloMax[i]; this.guard[i] = this.guardMax[i] }
    this.note(HEAL, this.x[i], this.y[i], this.z[i], 0, 0, RADIUS[this.type[i]], this.side[i], -1, this.type[i], 0, i)
  }
  /** Drills and research reach everybody who is already out there. */
  refit(side: number) {
    const { mods } = this.battle.sides[side]
    for (let i = 0; i < this.top; i++) if (this.alive[i] === LIVING && this.side[i] === side) {
      const guard = this.guardFor(i), halo = this.max[i] * mods.shield
      if (guard > this.guardMax[i]) this.guard[i] += guard - this.guardMax[i]
      if (halo > this.haloMax[i]) this.halo[i] += halo - this.haloMax[i]
      this.guardMax[i] = guard; this.haloMax[i] = halo
    }
  }

  // ---- lookups ---------------------------------------------------------------------------
  cellAt(x: number, y: number) { return Math.max(0, Math.min(GH - 1, (y / CELL) | 0)) * GW + Math.max(0, Math.min(GW - 1, (x / CELL) | 0)) }
  index() {
    const { x, y, z, alive, side, type, duty, first, next, weight, top } = this, { open, cores } = this.battle.field
    for (const list of first) list.fill(-1)
    for (const list of this.census) list.fill(0)
    weight[0].fill(0); weight[1].fill(0); this.wrecks.length = this.bigs.length = this.bearers.length = this.litter.length = 0
    for (let i = top - 1; i >= 0; i--) {
      if (!alive[i]) continue
      if (alive[i] === FALLEN) { if (this.act[i] !== PLUNGE) (this.wreckage(i) ? this.wrecks : this.litter).push(i); continue }
      this.census[side[i]][type[i]]++
      // Nothing reaches whoever is under the ground.
      if (z[i] < -1.5 || this.act[i] === DIG) continue
      const c = this.cellAt(x[i], y[i]), s = side[i], f = Math.max(0, Math.min(H - 1, y[i] | 0)) * W + Math.max(0, Math.min(W - 1, x[i] | 0))
      next[i] = first[s][c]; first[s][c] = i
      if (RADIUS[type[i]] > 1) this.bigs.push(i)
      if (this.guard[i] > 0 && (this.act[i] === STAND || this.act[i] === RUSH)) this.bearers.push(i)
      // The towers of the front and the tactics look at the open field and at whoever comes close to their base; what
      // happens further out is up to the troops there. Whoever still waits at home is out of their sight.
      if (s < 2 && duty[i] !== HOLD && duty[i] !== MUSTER && !this.unseen(i) && (open[f] || (x[i] - cores[1 - s][0]) ** 2 + (y[i] - cores[1 - s][1]) ** 2 < YARD * YARD)) weight[s][c] += Math.sqrt(UNITS[type[i]].power)
    }
    for (let e = 0; e < 3; e++) this.present[e] = this.kinds.filter(k => this.census[e][k])
  }
  private readonly kinds = UNITS.map((_, k) => k)
  /** Whether nobody can make somebody out. Whatever goes off next to him hurts him all the same. */
  unseen(i: number) { return this.cloak[i] === 1 && this.battle.time > this.seenUntil[i] }
  /** Whether a body or tower with this duty at this place fights that body. The other one is never of the same side. */
  hostile(duty: number, post: number, j: number) {
    const other = this.duty[j]
    if (duty === GUARD || duty === HOLD) return other === RAID && this.post[j] === post
    if (other === GUARD || other === HOLD) return duty === RAID && this.post[j] === post
    return true
  }
  /** Lists every living enemy whose body reaches into a circle on the ground. The list is reused by the next call. */
  readonly found: number[] = []
  around(side: number, duty: number, post: number, x: number, y: number, r: number): number[] {
    const { found, first, next, type } = this, wide = r + 2.1, x0 = Math.max(0, ((x - wide) / CELL) | 0), x1 = Math.min(GW - 1, ((x + wide) / CELL) | 0), y0 = Math.max(0, ((y - wide) / CELL) | 0), y1 = Math.min(GH - 1, ((y + wide) / CELL) | 0)
    found.length = 0
    for (let e = 0; e < 3; e++) {
      if (e === side) continue
      const heads = first[e]
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let j = heads[cy * GW + cx]; j >= 0; j = next[j]) {
        const dx = this.x[j] - x, dy = this.y[j] - y, reach = r + RADIUS[type[j]]
        if (dx * dx + dy * dy < reach * reach && this.hp[j] > 0 && this.hostile(duty, post, j)) found.push(j)
      }
    }
    return found
  }
  /** Friends in a circle, for whoever helps them. */
  friends(side: number, x: number, y: number, r: number): number[] {
    const { found, first, next } = this, x0 = Math.max(0, ((x - r) / CELL) | 0), x1 = Math.min(GW - 1, ((x + r) / CELL) | 0), y0 = Math.max(0, ((y - r) / CELL) | 0), y1 = Math.min(GH - 1, ((y + r) / CELL) | 0)
    found.length = 0
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let j = first[side][cy * GW + cx]; j >= 0; j = next[j])
      if ((this.x[j] - x) ** 2 + (this.y[j] - y) ** 2 < r * r && this.hp[j] > 0) found.push(j)
    return found
  }
  /** Whether nothing but air is between two spots at the height of a chest. */
  sees(x0: number, y0: number, x1: number, y1: number) { return this.clear(this.wall, x0, y0, x1, y1) }
  /** Whether one can walk straight from one spot to another. One can look across a chasm, but nobody walks over it. */
  walks(x0: number, y0: number, x1: number, y1: number) { return this.clear(this.battle.field.rock, x0, y0, x1, y1) }
  private clear(full: ArrayLike<number>, x0: number, y0: number, x1: number, y1: number) {
    const dx = x1 - x0, dy = y1 - y0, d = hyp(dx, dy), n = Math.ceil(d / .8)
    for (let k = 1; k < n; k++) if (full[Math.max(0, Math.min(H - 1, (y0 + dy * k / n) | 0)) * W + Math.max(0, Math.min(W - 1, (x0 + dx * k / n) | 0))]) return false
    return true
  }
  /** The most tempting enemy a weapon can reach from a spot, or -1. */
  nearest(side: number, duty: number, post: number, x: number, y: number, sight: number, weapon: Weapon, clear = false): number {
    const { first, next, type, wall } = this, gx = Math.max(0, Math.min(GW - 1, (x / CELL) | 0)), gy = Math.max(0, Math.min(GH - 1, (y / CELL) | 0)), rings = Math.ceil((sight + 2.1) / CELL) + 1
    const { prey, near: close = -99 } = weapon, like = likeOf(weapon)
    let best = -1, near = Infinity, stop = rings, most = 1, any = false
    for (let e = 0; e < 3; e++) if (e !== side) for (const k of this.present[e]) { if (IS_AIR[k] ? prey !== 'ground' : prey !== 'air') any = true; if (like[k] > most) most = like[k] }
    if (!any) return -1
    for (let ring = 0; ring <= stop; ring++) {
      const y0 = Math.max(0, gy - ring), y1 = Math.min(GH - 1, gy + ring)
      for (let cy = y0; cy <= y1; cy++) {
        const step = cy === gy - ring || cy === gy + ring ? 1 : Math.max(1, ring * 2)
        for (let cx = gx - ring; cx <= gx + ring; cx += step) {
          if (cx < 0 || cx >= GW) continue
          for (let e = 0; e < 3; e++) {
            if (e === side) continue
            for (let j = first[e][cy * GW + cx]; j >= 0; j = next[j]) {
              const kind = type[j], flier = IS_AIR[kind]
              if (flier ? prey === 'ground' : prey === 'air') continue
              if (this.hp[j] <= 0 || this.cloak[j] && this.unseen(j) || !this.hostile(duty, post, j)) continue
              const d = hyp(this.x[j] - x, this.y[j] - y) - RADIUS[kind]
              if (d > sight || d < close) continue
              // Whatever the weapon is made for looks closer than it is; whoever lies on the ground can wait.
              const cost = Math.max(0, d) / like[kind] + (this.act[j] === DOWN || this.act[j] === FLY ? 2 : 0)
              if (cost < near && !(clear && wall.length && !this.sees(x, y, this.x[j], this.y[j]))) { near = cost; best = j; stop = Math.min(rings, Math.ceil(cost * most / CELL) + 1) }
            }
          }
        }
      }
    }
    return best
  }
  /** The thickest crowd of a side's enemies in reach of a spot. */
  densest(side: number, x: number, y: number, reach: number, near = 0): [x: number, y: number, weight: number] | null {
    const list = this.weight[1 - side]
    let best = 0, bx = 0, by = 0
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
      const c = gy * GW + gx
      if (!list[c]) continue
      const cx = (gx + .5) * CELL, cy = (gy + .5) * CELL
      const far = (cx - x) ** 2 + (cy - y) ** 2
      if (far > reach * reach || far < near * near) continue
      let sum = list[c] * 1.4
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && gx + dx >= 0 && gx + dx < GW && gy + dy >= 0 && gy + dy < GH) sum += list[c + dy * GW + dx] * .7
      if (sum > best) { best = sum; bx = cx; by = cy }
    }
    return best ? [bx, by, best] : null
  }
  /** Where a crowd will be some seconds from now if it walks on like this. */
  ahead(side: number, x: number, y: number, r: number, seconds: number): [x: number, y: number] {
    let n = 0, vx = 0, vy = 0
    for (const j of this.friends(side, x, y, r)) { n++; vx += this.vx[j]; vy += this.vy[j] }
    return n ? [Math.max(1, Math.min(W - 1, x + vx / n * seconds * .8)), Math.max(1, Math.min(H - 1, y + vy / n * seconds * .8))] : [x, y]
  }

  // ---- blows -------------------------------------------------------------------------------
  enter(i: number, act: number, seconds: number) { this.act[i] = act; this.actAt[i] = this.battle.time; this.actFor[i] = seconds; if (act !== STAND) { this.swing[i] = 0; this.vx[i] *= .3; this.vy[i] *= .3 } }
  /** Half the width a shield covers. Drills widen it, and shields locked with their neighbours leave no gap. */
  shieldWidth(j: number) { const type = this.type[j]; return (UNITS[type].skill.reach?.[this.battle.drillOf(this.side[j], type)] ?? RADIUS[type]) * (this.locked[j] ? 1.2 : 1) }
  /** Whether a shield is up and faces a blow that travels this way. */
  covers(j: number, dx: number, dy: number) {
    const kind = this.type[j]
    return this.guard[j] > 0 && (this.act[j] === STAND || this.act[j] === RUSH) && -(dx * Math.cos(this.face[j]) + dy * Math.sin(this.face[j])) > GUARD_COS[kind]
  }
  /** Gives a body a push of so many metres a second for somebody of mass 1, a share of it upwards. Returns by how much its speed changed. */
  shove(j: number, dx: number, dy: number, push: number, lift = 0): number {
    const { act, kx, ky, vz, shock, battle } = this, kind = this.type[j], { time } = battle, state = act[j]
    if (!push || state === HELD || state === PLUNGE || state === DIG) return 0
    const side = this.side[j], footing = side === NEUTRAL ? 1 : battle.sides[side].mods.footing
    let dv = push / (MASS[kind] * footing)
    const living = this.alive[j] === LIVING
    if (living && time < this.firm[j]) dv *= .4
    // Whoever is in the air or on the ground already is not juggled for ever.
    if (living && (state === FLY || state === DOWN || state === RISE)) dv *= time > this.offFeet[j] + MERCY ? .12 : state === FLY ? .5 : .7
    if (dv < .03) return 0
    dv = Math.min(FASTEST, dv)
    this.joltX[j] = dx; this.joltY[j] = dy; this.jolt[j] = Math.min(1.5, dv * .35); this.joltAt[j] = time
    shock[j] += dv
    if (living) battle.witness?.shoved(j)
    if (IS_AIR[kind] && living) { kx[j] += dx * dv * .8; ky[j] += dy * dv * .8; vz[j] += (lift - .25) * dv * .5; if (shock[j] > TOPPLE && state === STAND) this.enter(j, STAGGER, .5); return dv }
    const flat = 1 - lift * .4
    kx[j] += dx * dv * flat; ky[j] += dy * dv * flat
    const speed = hyp(kx[j], ky[j])
    if (speed > FASTEST) { kx[j] *= FASTEST / speed; ky[j] *= FASTEST / speed }
    if (state === LEAP) return dv
    if (state === FLY) { vz[j] = Math.min(9, vz[j] + dv * lift * .7); return dv }
    if (IS_WHEELED[kind]) { if (shock[j] > TOPPLE * .8 && living) this.enter(j, STAGGER, .55); return dv }
    if (dv >= LAUNCH && lift > .08) {
      this.release(j)
      vz[j] = Math.min(10, Math.max(vz[j], 1.4 + dv * lift * 1.12))
      this.whirl[j] = Math.min(13, 1.5 + dv * .72) * (.75 + (j * 37 % 50) / 100)
      this.bumped[j] = -1; this.bounces[j] = 0
      this.fall(j); this.feats.launched++; battle.witness?.thrown(j, 1)
      this.note(LAUNCHED, this.x[j], this.y[j], .3, dx, dy, dv, side, -1, kind, lift, j)
    } else if (shock[j] >= TOPPLE && state !== DOWN) {
      // Off his feet: a short hop, then he slides on his back.
      this.release(j)
      vz[j] = 1.2 + dv * lift * .6; this.whirl[j] = 3.4; this.bumped[j] = -1; this.bounces[j] = 1
      this.fall(j); this.feats.toppled++; battle.witness?.thrown(j, 2)
    } else if (shock[j] >= SWAY && (state === STAND || state === RUSH || state === STAGGER || state === RISE)) {
      if (state === RUSH && MASS[kind] > 3) return dv
      this.enter(j, STAGGER, .28 + .07 * Math.min(5, shock[j]))
    }
    return dv
  }
  /** Sends somebody through the air at exactly this speed, whatever he weighs. */
  throwOff(j: number, kx: number, ky: number, vz: number, whirl: number, side: number) {
    this.release(j)
    this.kx[j] = kx; this.ky[j] = ky; this.vz[j] = vz; this.whirl[j] = whirl; this.bumped[j] = -1; this.bounces[j] = 1; this.bySide[j] = side
    this.fall(j); this.feats.launched++; this.battle.witness?.thrown(j, 1)
  }
  /** Off his feet, and remembers since when. */
  private fall(j: number) {
    const { act } = this
    if (act[j] !== FLY && act[j] !== DOWN && act[j] !== RISE) this.offFeet[j] = this.battle.time
    this.enter(j, FLY, 9)
  }
  /** Nobody gets up in peace if somebody keeps kicking him: this long he stands firmer. */
  private steady(i: number) { this.firm[i] = this.battle.time + FIRM; this.shock[i] = 0 }
  /** A blow lands on somebody. `dx`, `dy` is the way it travels. With `on` 1 it is the shield in his hand for certain, with 2 it is
   * not; otherwise the way it comes from decides. Returns what it met: `FLESH`, `HALO` or `SHIELD`. */
  harm(j: number, amount: number, weapon: Weapon | null, side: number, by: number, dx: number, dy: number, force = 1, x = this.x[j], y = this.y[j], z = -1, on = 0, push = (weapon?.push ?? 0) * force, lift = weapon?.lift ?? 0): number {
    const kind = this.type[j], { battle } = this, { time } = battle, unit = UNITS[kind]
    if (this.alive[j] !== LIVING) return NOTHING
    if (weapon) { amount *= biteOf(weapon)[kind]; if (weapon.mark) this.marked[j] = time + weapon.mark }
    let how = 0
    if (by >= 0) {
      amount *= LEANS[STRIKES[this.type[by]] + STRUCK[kind]]
      if (beats(this.type[by], kind)) { how = KEEN; if (side < 2 && battle.sides[side].report) { amount *= WEAK; how |= BARED } }
    }
    if (time < this.marked[j]) amount *= MARKED
    if (side < 2 && battle.sides[side].quarry === unit.klass) amount *= QUARRY
    amount *= battle.wounds(j)
    let met = FLESH, shielded = 0, taken = 0
    if (z < 0) z = this.z[j] + HEIGHT[kind] * .6
    this.by[j] = by; this.bySide[j] = side
    // ---- the shield in the hand takes everything that comes from the front
    if (weapon?.breach) { if (this.guard[j] > 0 && this.covers(j, dx, dy)) this.guard[j] = Math.max(1, this.guard[j] - amount * .3) }
    else if (on === 1 || !on && this.guardMax[j] && this.covers(j, dx, dy)) {
      shielded = Math.min(this.guard[j], amount * (this.locked[j] ? .75 : 1))
      this.guard[j] -= amount * (this.locked[j] ? .75 : 1); this.guardAt[j] = time; met = SHIELD; this.feats.blocked++
      push *= this.locked[j] ? .12 : .3; lift = 0
      if (this.guard[j] <= 0) {
        this.guard[j] = 0; this.brokeAt[j] = time; push = Math.max(push, MASS[kind] * SWAY)
        this.note(GUARD_BREAK, x, y, z, dx, dy, 1, this.side[j], -1, kind, 0, j)
      }
      amount *= weapon?.seep ?? 0
    } else if (SOFT[kind] > 1 && dx * Math.cos(this.heading[j]) + dy * Math.sin(this.heading[j]) > .35) amount *= SOFT[kind]
    // ---- then the shield of energy, then the body
    if (amount > 0 && this.halo[j] > 0) {
      taken = Math.min(this.halo[j], amount)
      this.halo[j] -= taken; amount -= taken; push *= .7; if (met !== SHIELD) met = HALO
      if (this.halo[j] <= 0) this.note(HALO_BREAK, this.x[j], this.y[j], this.z[j] + HEIGHT[kind] * .5, dx, dy, RADIUS[kind], this.side[j], -1, kind, 0, j)
    }
    if (met !== SHIELD) this.haloAt[j] = time
    battle.witness?.hurt(j, by, side, weapon, met, Math.max(0, amount), taken, shielded)
    if (amount > 0) {
      this.hp[j] -= amount; this.hurtAt[j] = time
      if (weapon?.burn) { this.burnUntil[j] = time + weapon.burn[1]; this.burnBy[j] = Math.max(this.burnBy[j], weapon.burn[0]); this.burnFrom[j] = side }
      if (weapon?.slow) { this.slowUntil[j] = time + weapon.slow[1]; this.slowBy[j] = weapon.slow[0]; if (weapon.burn) this.venom[j] = 1 }
      if (weapon?.stun && MASS[kind] < 12 && this.act[j] === STAND && battle.random() < weapon.stun[0]) this.enter(j, STUN, weapon.stun[1])
      if (unit.skill.kind === 'thorns') battle.skills.pricked(j, by, amount, weapon?.kind === 'swing')
    }
    if (push) this.shove(j, dx, dy, push, lift)
    this.note(HIT, x, y, z, dx, dy, Math.min(4, (amount || (weapon?.damage ?? 10)) / 30), side, weapon ? battle.shots.lookOf(weapon) : -1, kind, met | how, j)
    return met
  }

  /** The same for a blow that is not from a weapon. */
  strike(j: number, amount: number, push: number, lift: number, side: number, by: number, dx: number, dy: number) { return this.harm(j, amount, null, side, by, dx, dy, 1, this.x[j], this.y[j], -1, 0, push, lift) }
  /** Harm that comes a little at a time and pushes nobody. */
  wear(j: number, amount: number, side: number) {
    const taken = Math.min(this.halo[j], amount), { time } = this.battle
    this.halo[j] -= taken; this.hp[j] -= (amount - taken) * this.battle.wounds(j); this.haloAt[j] = time; this.bySide[j] = side
    if (amount > taken) this.hurtAt[j] = time
    this.battle.witness?.worn(j, side, amount)
  }
  /** Pulls at a body without a blow. Close to the middle its feet leave the ground. */
  drag(j: number, dx: number, dy: number, dv: number, near: number) {
    const kind = this.type[j], pull = dv / Math.sqrt(MASS[kind])
    if (this.act[j] === HELD || this.act[j] === PLUNGE || this.act[j] === DIG) return
    this.kx[j] += dx * pull; this.ky[j] += dy * pull
    this.battle.witness?.shoved(j)
    const speed = hyp(this.kx[j], this.ky[j])
    if (speed > 8) { this.kx[j] *= 8 / speed; this.ky[j] *= 8 / speed }
    if (near > .55 && MASS[kind] < 4 && !IS_AIR[kind] && this.act[j] !== FLY) { this.vz[j] = 2.4; this.whirl[j] = 5; this.bumped[j] = -1; this.bounces[j] = 1; this.fall(j) }
    else if (this.act[j] === FLY && this.z[j] < 1.4 && near > .2) this.vz[j] += GRAVITY * STEP * 1.15
  }

  // ---- one step for every body -------------------------------------------------------------
  move() {
    const { battle, alive, x, y, z, px, py, pz, vx, vy, kx, ky, vz, act, actAt, actFor, shock, type, heading, face, wall } = this, { time, field } = battle, { rock } = field
    const drag = Math.exp(-SLIDE * STEP), calm = Math.exp(-4.5 * STEP)
    for (let i = 0; i < this.top; i++) {
      if (!alive[i]) continue
      const kind = type[i], air = IS_AIR[kind], living = alive[i] === LIVING, r = RADIUS[kind]
      px[i] = x[i]; py[i] = y[i]; pz[i] = z[i]
      if (living) { shock[i] *= calm; if (shock[i] < .05) shock[i] = 0; this.recover(i) }
      const state = act[i]
      if (state === HELD) continue
      if (state === PLUNGE) {
        vz[i] -= GRAVITY * STEP; z[i] += vz[i] * STEP; x[i] += kx[i] * STEP; y[i] += ky[i] * STEP
        if (z[i] < -26) { if (living) this.hp[i] = 0; else { alive[i] = 0; this.free.push(i) } }
        continue
      }
      if (state === FLY || state === LEAP) { this.fly(i, state === LEAP); continue }
      if (state === DIG) { battle.skills.digging(i); continue }

      // ---- on the ground, or cruising above it
      if (state !== STAND && state !== RUSH && time - actAt[i] >= actFor[i]) {
        if (!living) { /* lies where it fell */ }
        else if (state === DOWN) { if (hyp(kx[i], ky[i]) < 1.2) this.enter(i, RISE, IS_GIANT[kind] ? 1.3 : GET_UP) }
        else { if (state === RISE) this.steady(i); act[i] = STAND; actAt[i] = time }
      }
      const now = act[i]
      if (now === DOWN) {
        const speed = hyp(kx[i], ky[i]), rest = Math.max(0, speed - SCRAPE * STEP)
        if (speed > 0) { kx[i] *= rest / speed; ky[i] *= rest / speed }
        if (rest > 3.4) this.bowl(i, rest)
      } else { kx[i] *= drag; ky[i] *= drag; if (Math.abs(kx[i]) + Math.abs(ky[i]) < .05) kx[i] = ky[i] = 0 }
      if (now !== STAND && now !== RUSH) { vx[i] *= .8; vy[i] *= .8 }

      let sx = 0, sy = 0
      if (living) {
        // ---- everyone needs elbow room, and the heavy ones get it
        const mass = MASS[kind], reach = r + 2, x0 = Math.max(0, ((x[i] - reach) / CELL) | 0), x1 = Math.min(GW - 1, ((x[i] + reach) / CELL) | 0), y0 = Math.max(0, ((y[i] - reach) / CELL) | 0), y1 = Math.min(GH - 1, ((y[i] + reach) / CELL) | 0), roomy = air ? 1.45 : 1.12
        for (let e = 0; e < 3; e++) for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let j = this.first[e][cy * GW + cx]; j >= 0; j = this.next[j]) {
          if (j === i) continue
          const other = type[j]
          // An unseen one slips between everybody.
          if (IS_AIR[other] !== air || act[j] === HELD || z[j] > z[i] + 1.5 || this.side[i] !== e && (this.cloak[i] || this.cloak[j])) continue
          const dx = x[i] - x[j], dy = y[i] - y[j], gap = (r + RADIUS[other]) * roomy, d2 = dx * dx + dy * dy
          if (d2 >= gap * gap) continue
          const d = Math.sqrt(d2) || .01, mine = MASS[other] / (mass + MASS[other]), part = act[j] === DOWN ? .25 : 1
          // Two bodies on the same spot part by index instead of by chance.
          const push = (gap - d) / d * mine * .5 * part
          sx += (d2 > 1e-6 ? dx : i > j ? .01 : -.01) * push; sy += (d2 > 1e-6 ? dy : i & 1 ? .01 : -.01) * push
        }
        const limit = .1, sd = hyp(sx, sy)
        if (sd > limit) { sx *= limit / sd; sy *= limit / sd }
      }
      let nx = x[i] + (vx[i] + kx[i]) * STEP + sx, ny = y[i] + (vy[i] + ky[i]) * STEP + sy
      if (air) {
        // Fliers sag under a blow and climb back.
        const goal = CRUISE + i % 5 * .4
        vz[i] += ((goal - z[i]) * 5 - vz[i] * 3.2) * STEP; z[i] += vz[i] * STEP
        x[i] = Math.max(.5, Math.min(W - .5, nx)); y[i] = Math.max(.5, Math.min(H - .5, ny))
        continue
      }
      if (living && now !== DOWN) { this.aside(i, nx, ny); nx = this.spot[0]; ny = this.spot[1] }
      const thrown = Math.abs(kx[i]) + Math.abs(ky[i]) > .9 || !living, c = Math.max(0, Math.min(H - 1, ny | 0)) * W + Math.max(0, Math.min(W - 1, nx | 0)), out = nx < .5 || ny < .5 || nx >= W - .5 || ny >= H - .5
      if (wall[c] && !out) {
        // Into the rock: it hurts, and it throws one back.
        const speed = hyp(kx[i], ky[i])
        if (speed > 4.5) this.crash(i, speed)
        kx[i] *= -.3; ky[i] *= -.3
        if (!wall[(y[i] | 0) * W + (nx | 0)]) ny = y[i]
        else if (!wall[(ny | 0) * W + (x[i] | 0)]) nx = x[i]
        else if (wall[(y[i] | 0) * W + (x[i] | 0)]) [nx, ny] = this.unstick(x[i], y[i])
        else { nx = x[i]; ny = y[i] }
      } else if (out || rock[c]) {
        if (thrown) {
          // Pushed over the brink.
          if (out || field.shore(nx, ny) > .15) { this.overBrink(i); x[i] = nx; y[i] = ny; continue }
        } else {
          nx = Math.max(.5, Math.min(W - .51, nx)); ny = Math.max(.5, Math.min(H - .51, ny))
          if (rock[(ny | 0) * W + (nx | 0)]) {
            if (!rock[(y[i] | 0) * W + (nx | 0)]) ny = y[i]
            else if (!rock[(ny | 0) * W + (x[i] | 0)]) nx = x[i]
            else if (rock[(y[i] | 0) * W + (x[i] | 0)]) [nx, ny] = this.unstick(x[i], y[i])
            else { nx = x[i]; ny = y[i] }
          }
        }
      }
      x[i] = nx; y[i] = ny; z[i] = 0
      if (living && now === STAND) {
        // Feet follow the way one walks, or the shoulders while one stands.
        const speed = hyp(vx[i], vy[i]), goal = speed > .5 ? Math.atan2(vy[i], vx[i]) : this.pivot[i] ? heading[i] : face[i]
        // Somebody who backs off keeps his front to the enemy.
        const back = speed > .5 && this.aiming[i] && Math.cos(goal - face[i]) < -.3
        heading[i] = turnTo(heading[i], back ? goal + Math.PI : goal, AGILITY[kind] * STEP)
      }
    }
  }
  /** Shields come back once nobody has struck them for a while; fire and venom do not wait. */
  private recover(i: number) {
    const { battle } = this, { time } = battle
    if (this.halo[i] < this.haloMax[i] && time > this.haloAt[i] + HALO_REST) this.halo[i] = Math.min(this.haloMax[i], this.halo[i] + this.haloMax[i] * HALO_BACK * STEP)
    if (this.guard[i] < this.guardMax[i]) {
      if (this.guard[i] <= 0) { if (time > this.brokeAt[i] + GUARD_BROKEN) this.guard[i] = this.guardMax[i] * .4 }
      else if (time > this.guardAt[i] + GUARD_REST) this.guard[i] = Math.min(this.guardMax[i], this.guard[i] + this.guardMax[i] * GUARD_BACK * STEP)
    }
    if (this.leash[i] && time > this.leash[i]) { this.hp[i] = 0; this.bySide[i] = NEUTRAL; this.note(WITHERED, this.x[i], this.y[i], 0, 0, 0, RADIUS[this.type[i]], this.side[i], -1, this.type[i], 0, i) }
    if (this.turnedUntil[i] && time > this.turnedUntil[i]) this.defect(i, this.home[i] as Side, 0)
    if (time < this.burnUntil[i]) { this.hp[i] -= this.burnBy[i] * STEP; this.bySide[i] = this.burnFrom[i]; this.haloAt[i] = time; battle.witness?.worn(i, this.burnFrom[i], this.burnBy[i] * STEP) } else if (this.burnBy[i]) { this.burnBy[i] = 0; this.venom[i] = 0 }
  }
  /** Keeps feet out of buildings and big wrecks, sliding around the corner that leads onwards. */
  private aside(i: number, nx: number, ny: number) {
    const { battle, vx, vy, side } = this, kind = this.type[i], r = RADIUS[kind]
    for (const s of battle.structsNear(nx, ny)) {
      // Giants step over their own buildings, and over every turret: between one and a rock there may be no way round for them.
      if (IS_GIANT[kind] && s.kind !== 'core' && (s.side === side[i] || s.kind === 'turret')) continue
      const dx = nx - s.x, dy = ny - s.y, gap = s.r * .92 + r * .75
      if (Math.abs(dx) > gap || Math.abs(dy) > gap) continue
      const d = hyp(dx, dy)
      if (d < gap && d > .01) {
        const speed = hyp(this.kx[i], this.ky[i])
        if (speed > 4.5) { this.crash(i, speed); this.kx[i] *= -.3; this.ky[i] *= -.3 }
        const cross = vx[i] * -dy + vy[i] * dx, step = SPEED[kind] * STEP * .75, on = battle.time < this.roundTill[i], turn = on ? this.round[i] - 1 : Math.abs(cross) < SPEED[kind] * d * .3 ? i & 1 ? 1 : -1 : cross > 0 ? 1 : -1
        nx = s.x + dx / d * gap - dy / d * turn * step; ny = s.y + dy / d * gap + dx / d * turn * step
        // With rock on this side it has to be the other one, for as long as it takes to get past.
        if (!on && this.wall[(ny | 0) * W + (nx | 0)]) { this.round[i] = 1 - turn; this.roundTill[i] = battle.time + 2 }
      }
    }
    if (!IS_GIANT[kind]) for (const p of battle.fields.pillars) {
      const dx = nx - p.x, dy = ny - p.y, gap = p.r + r * .85, d = hyp(dx, dy)
      if (d < gap && d > .01) { const turn = vx[i] * -dy + vy[i] * dx > 0 ? 1 : -1, step = SPEED[kind] * STEP * .6; nx = p.x + dx / d * gap - dy / d * turn * step; ny = p.y + dy / d * gap + dx / d * turn * step }
    }
    if (!IS_GIANT[kind]) for (const j of this.wrecks) {
      const dx = nx - this.x[j], dy = ny - this.y[j], gap = RADIUS[this.type[j]] * .8 + r * .7
      if (Math.abs(dx) > gap || Math.abs(dy) > gap) continue
      const d = hyp(dx, dy)
      if (d < gap && d > .01) { const turn = vx[i] * -dy + vy[i] * dx > 0 ? 1 : -1, step = SPEED[kind] * STEP * .7; nx = this.x[j] + dx / d * gap - dy / d * turn * step; ny = this.y[j] + dy / d * gap + dx / d * turn * step }
    }
    this.spot[0] = nx; this.spot[1] = ny
  }
  /** Somebody is in the air, thrown or on a leap of his own. */
  private fly(i: number, own: boolean) {
    const { battle, x, y, z, kx, ky, vz, wall } = this, { field } = battle, kind = this.type[i], living = this.alive[i] === LIVING
    vz[i] -= GRAVITY * (IS_AIR[kind] && !living ? .75 : 1) * STEP
    let nx = x[i] + kx[i] * STEP, ny = y[i] + ky[i] * STEP
    z[i] += vz[i] * STEP
    const out = nx < 0 || ny < 0 || nx >= W || ny >= H, c = out ? 0 : (ny | 0) * W + (nx | 0), speed = hyp(kx[i], ky[i])
    if (!out && z[i] < 2.7 && wall[c] && !own) {
      if (speed > 3) this.crash(i, speed)
      kx[i] *= -.28; ky[i] *= -.28; nx = x[i]; ny = y[i]
    } else if (!own && z[i] < 3.4) for (const s of battle.structsNear(nx, ny)) {
      const dx = nx - s.x, dy = ny - s.y, d = hyp(dx, dy)
      if (d < s.r * .9 + RADIUS[kind] * .5 && kx[i] * dx + ky[i] * dy < 0) {
        if (speed > 3) { this.crash(i, speed); if (s.kind !== 'site' && s.side !== this.bySide[i]) battle.batter(battle.structById((s as { id?: number }).id ?? -1), speed * MASS[kind] * 6, this.bySide[i]) }
        kx[i] = dx / d * speed * .25; ky[i] = dy / d * speed * .25; nx = x[i]; ny = y[i]
        break
      }
    }
    x[i] = nx; y[i] = ny
    if (!own && z[i] < 1.9 && speed > 3) this.bowl(i, speed)
    if (z[i] > 0) return
    if (out || field.shore(nx, ny) > .1) { this.overBrink(i); return }
    // ---- down again
    const hard = -vz[i]
    z[i] = 0
    if (own) { vz[i] = 0; kx[i] *= .15; ky[i] *= .15; battle.skills.landed(i); return }
    if (IS_AIR[kind] && !living && !this.scrap[i]) {
      // A flier that has been shot down goes up in flames where it hits.
      this.scrap[i] = 1; vz[i] = 0; this.enter(i, DOWN, 1); kx[i] *= .4; ky[i] *= .4
      this.note(CRASH, nx, ny, 0, kx[i], ky[i], RADIUS[kind], this.side[i], -1, kind, 0, i)
      battle.cause = CRASHING
      battle.shots.quake(this.bySide[i], nx, ny, 1 + RADIUS[kind] * 1.3, 30 * MASS[kind], 5 + MASS[kind], .5, null)
      battle.cause = PLAINLY
      battle.skills.crashed(i)
      return
    }
    this.note(THUD, nx, ny, 0, kx[i], ky[i], Math.min(3, hard * .16 + speed * .1) * Math.sqrt(MASS[kind]), this.side[i], -1, kind, hard, i)
    if (living && hard > 5) this.hp[i] -= (hard - 5) ** 2 * 2.2 * Math.sqrt(MASS[kind])
    if (hard > 5.5 && speed > 3 && !this.bounces[i]) { this.bounces[i] = 1; vz[i] = hard * .34; kx[i] *= .72; ky[i] *= .72; this.whirl[i] *= .6; return }
    vz[i] = 0; this.enter(i, DOWN, living ? LIE + Math.min(.7, speed * .06) : .3)
    if (living) battle.witness?.landed(i)
  }
  /** A body that hits a rock or a wall. */
  private crash(i: number, speed: number) {
    const kind = this.type[i]
    this.feats.slammed++
    if (this.alive[i] === LIVING) { this.hp[i] -= speed * speed * .9 * Math.sqrt(MASS[kind]); this.hurtAt[i] = this.battle.time; if (this.act[i] === STAND) this.enter(i, STAGGER, .5) }
    this.note(SLAM, this.x[i], this.y[i], this.z[i] + HEIGHT[kind] * .5, this.kx[i], this.ky[i], Math.min(3, speed * .2) * Math.sqrt(MASS[kind]), this.side[i], -1, kind, speed, i)
  }
  private overBrink(i: number) {
    if (this.act[i] === PLUNGE) return
    this.feats.brink++
    this.vz[i] = Math.min(this.vz[i], -.5); this.whirl[i] = Math.max(3, this.whirl[i])
    this.release(i); this.enter(i, PLUNGE, 9)
    if (this.alive[i] === LIVING) this.battle.witness?.brink(i)
    this.note(OVER_BRINK, this.x[i], this.y[i], 0, this.kx[i], this.ky[i], RADIUS[this.type[i]], this.side[i], -1, this.type[i], 0, i)
  }
  /** A flying or sliding body takes others along, whoever they fight for; its own thrower's people come off lightly. */
  private bowl(i: number, speed: number) {
    const { x, y, z, act, type, first, next } = this, kind = type[i], r = RADIUS[kind], mass = MASS[kind], x0 = Math.max(0, ((x[i] - r - 1.2) / CELL) | 0), x1 = Math.min(GW - 1, ((x[i] + r + 1.2) / CELL) | 0), y0 = Math.max(0, ((y[i] - r - 1.2) / CELL) | 0), y1 = Math.min(GH - 1, ((y[i] + r + 1.2) / CELL) | 0)
    for (let e = 0; e < 3; e++) for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let j = first[e][cy * GW + cx]; j >= 0; j = next[j]) {
      if (j === i || j === this.bumped[i] || act[j] !== STAND && act[j] !== STAGGER && act[j] !== RUSH || IS_AIR[type[j]] || z[i] > HEIGHT[type[j]]) continue
      const dx = x[j] - x[i], dy = y[j] - y[i], d = hyp(dx, dy) || .01
      if (d > (r + RADIUS[type[j]]) * .95 || (dx * this.kx[i] + dy * this.ky[i]) <= 0) continue
      const own = this.bySide[i] === e ? .4 : 1, other = MASS[type[j]], nx = (dx / d + this.kx[i] / speed) * .6, ny = (dy / d + this.ky[i] / speed) * .6, n = hyp(nx, ny) || 1
      this.bumped[i] = j; this.feats.bowled++; this.battle.witness?.bowled(i, j)
      this.note(HIT, (x[i] + x[j]) / 2, (y[i] + y[j]) / 2, z[i] + .7, nx / n, ny / n, 1, this.bySide[i], -1, type[j], FLESH, j)
      if (own === 1) this.hp[j] -= Math.min(60, speed * mass * 2.2)
      this.by[j] = this.by[i]; this.bySide[j] = this.bySide[i]
      this.shove(j, nx / n, ny / n, Math.min(mass, other * 1.6) * speed * .72 * own, .22)
      // What the other one takes along is missing here.
      const keep = Math.max(.35, 1 - other / (mass + other) * .9)
      this.kx[i] *= keep; this.ky[i] *= keep
      return
    }
  }
  unstick(x: number, y: number): [number, number] {
    const { rock } = this.battle.field
    for (let r = .7; r < 6; r += .7) for (let a = 0; a < 8; a++) {
      const nx = x + Math.cos(a * Math.PI / 4) * r, ny = y + Math.sin(a * Math.PI / 4) * r
      if (nx > .5 && ny > .5 && nx < W - .5 && ny < H - .5 && !rock[(ny | 0) * W + (nx | 0)]) return [x + (nx - x) * Math.min(1, .25 / r), y + (ny - y) * Math.min(1, .25 / r)]
    }
    return [x, y]
  }
  /** Speeds up or slows down towards a wish. Vehicles have to point where they want to go. */
  steer(i: number, wx: number, wy: number) {
    const kind = this.type[i]
    if (IS_WHEELED[kind] || IS_GIANT[kind]) {
      const want = hyp(wx, wy)
      this.pivot[i] = want > .05 ? 1 : 0
      if (want > .05) { const along = Math.cos(Math.atan2(wy, wx) - this.heading[i]); this.heading[i] = turnTo(this.heading[i], Math.atan2(wy, wx), (IS_GIANT[kind] ? 1.5 : 2.2) * STEP); const pace = want * Math.max(0, along) ** 2; wx = Math.cos(this.heading[i]) * pace; wy = Math.sin(this.heading[i]) * pace }
    }
    const dx = wx - this.vx[i], dy = wy - this.vy[i], d = hyp(dx, dy), most = PULL[kind] * STEP
    if (d <= most) { this.vx[i] = wx; this.vy[i] = wy } else { this.vx[i] += dx / d * most; this.vy[i] += dy / d * most }
  }
}
/** Turns an angle towards another one by at most so much. */
export function turnTo(from: number, to: number, most: number) {
  let d = to - from
  d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2
  return from + Math.max(-most, Math.min(most, d))
}
