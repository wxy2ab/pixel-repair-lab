// The troops: thousands of bodies in flat arrays. Everybody walks, looks for a target, shoots single shots that take
// time to arrive, and makes room for the next one. No drawing in here; the picture reads the arrays and the shot log.
import { RACES, RANK_DAMAGE as SKILL, RANK_HP, RANK_WORTH, UNITS as ALL_UNITS, unitIndex } from './content'
import type { Battle, Struct } from './engine'
import { H as HIGH, W as WIDE } from './maps'
import { RING as RADIUS, TURRET, WATCH as FAR } from './sites'
import { NEUTRAL as NOBODY, type Gun, type Owner, type Side, type UnitDef } from './types'

// The loops below read these millions of times a second; a plain local is much faster than a live import in Node.
const UNITS = ALL_UNITS, H = HIGH, W = WIDE, RING = RADIUS, WATCH = FAR, NEUTRAL = NOBODY, RANK_DAMAGE = SKILL

export const STEP = 1 / 15
export const SIDE_CAP = 2000
const NEUTRAL_CAP = 420
export const CAPACITY = SIDE_CAP * 2 + NEUTRAL_CAP
const CELL = 2.5, GW = Math.ceil(W / CELL), GH = Math.ceil(H / CELL), CELLS = GW * GH

/** What a body is there for. The main army and the places around the battlefield leave each other alone. */
export const FRONT = 0, MUSTER = 1, RAID = 2, GUARD = 3, HOLD = 4, RELIEF = 5
/** A base watches over the places on its own doorstep, this far around the core. */
export const YARD = 42
/** Troops hurry while there is nobody to shoot at, and run where the line is far away, so a long road does not starve an attack. */
const HASTE = 1.35, RUN = 1.1
/** Metres a second for everybody on the way to a place. */
const MARCH = 4.9
/** How high fliers hover, in metres. Only the picture cares. */
export const FLY = 4.4

// ---- every gun gets a number, so a shot in the air can be a few numbers too
export const GUNS: Gun[] = []
const TASTE: Float32Array[] = []
export function gunNumber(gun: Gun): number {
  let n = GUNS.indexOf(gun)
  if (n < 0) {
    n = GUNS.push(gun) - 1
    // Prefers what it is good at: twice the damage makes a target look half as far away.
    const taste = (vs = 1) => Math.min(3, Math.max(.3, 1 / (vs * vs)))
    TASTE.push(new Float32Array([taste(gun.vs?.light), taste(gun.vs?.heavy), taste(gun.vs?.air)]))
  }
  return n
}
const ARMOR = UNITS.map(unit => unit.armor === 'light' ? 0 : unit.armor === 'heavy' ? 1 : 2)
const FIRST = UNITS.map(unit => { const numbers = unit.guns.map(gunNumber); return numbers[0] })
// The rest are known from the start as well, so the picture can look all of them up.
for (const race of RACES) { gunNumber(race.core.gun); for (const { gun } of race.builds) if (gun) gunNumber(gun); if (race.gift.kind === 'fall') gunNumber(race.gift.gun) }
gunNumber(TURRET)
// Two that nobody carries: the shell of the sky gun and a rock from the belt. They only need a number for the picture.
for (const look of ['colossus', 'rock'] as const) gunNumber({ look, range: 0, every: 1, damage: 0, prey: 'both' })
/** An unseen soldier is noticed at last from this close, squared, and what its first shot is worth. */
const [VEIL] = RACES.flatMap(race => race.gift.kind === 'veil' ? [race.gift] : []), SPOT = VEIL.spot ** 2
/** How many beams meet on a target: one more now, and four fewer for every second that has gone by. */
export const kindle = (before: number, since: number) => Math.max(0, before - since * 4) + 1
const isAir = UNITS.map(unit => unit.armor === 'air')
const isMelee = UNITS.map(unit => unit.guns[0].range < 5)
/** How far a body looks for a target: a few steps beyond its reach, melee much farther, and as far as it can throw. */
const SIGHT = UNITS.map(unit => unit.guns[0].range < 5 ? Math.max(10, (unit.guns[1]?.range ?? 0) + 2) : unit.guns[0].range + 4)

/** Shots that were fired lately, as plain numbers for the graphics card. */
export interface ShotLog {
  /** Counts up for ever; an entry sits at `count % size`. */
  count: number
  readonly size: number
  readonly data: Float32Array
}
/** x, y, height of the muzzle; x, y, height of the target; time fired; seconds of flight; gun; side; unit type, -1 for a
 * building and -2 for a leap from one target to the next; whether it hits a building, plus twice the rank of whoever fired. */
export const SHOT_FIELDS = 12
/** Troops fire so much that their page is full after three seconds; what buildings hurl is on its way for longer. */
const LOG = 6144, HEAVY_LOG = 1024
/** Shots on their way at any time. */
const HITS = 1 << 15, SLOTS = 256

export class Crowd {
  top = 0
  readonly x = new Float32Array(CAPACITY); readonly y = new Float32Array(CAPACITY)
  readonly px = new Float32Array(CAPACITY); readonly py = new Float32Array(CAPACITY)
  readonly hp = new Float32Array(CAPACITY); readonly max = new Float32Array(CAPACITY)
  readonly type = new Uint8Array(CAPACITY); readonly side = new Uint8Array(CAPACITY)
  /** Gear, from 0 to 3: the level of the camp somebody comes from, less one. */
  readonly rank = new Uint8Array(CAPACITY)
  /** Not noticed yet by anybody who does not stand right in front of it. */
  readonly veiled = new Uint8Array(CAPACITY)
  /** How many beams have met on it lately, and when that was counted. */
  private readonly lit = new Float32Array(CAPACITY); private readonly litAt = new Float32Array(CAPACITY)
  readonly alive = new Uint8Array(CAPACITY); readonly gen = new Uint16Array(CAPACITY)
  readonly heading = new Float32Array(CAPACITY)
  /** When it last fired, and whether it has something to shoot at. */
  readonly fired = new Float32Array(CAPACITY); readonly aiming = new Uint8Array(CAPACITY)
  readonly hurtAt = new Float32Array(CAPACITY)
  readonly slow = new Float32Array(CAPACITY); private readonly slowBy = new Float32Array(CAPACITY)
  readonly duty = new Uint8Array(CAPACITY)
  /** The place it is sent to or guards, the expedition it belongs to, and whether its camp only fights for places. */
  readonly post = new Int8Array(CAPACITY); readonly crew = new Uint16Array(CAPACITY); readonly special = new Uint8Array(CAPACITY)
  readonly lane = new Uint8Array(CAPACITY)
  private readonly target = new Int32Array(CAPACITY); private readonly tgen = new Uint16Array(CAPACITY)
  private readonly mark = new Int32Array(CAPACITY)
  private readonly cool = new Float32Array(CAPACITY); private readonly cool2 = new Float32Array(CAPACITY)
  /** How the neighbours last shoved it, in metres per step. */
  private readonly shoveX = new Float32Array(CAPACITY); private readonly shoveY = new Float32Array(CAPACITY)
  private free: number[] = []
  // ---- lookups, rebuilt every step
  private readonly start = [new Int32Array(CELLS + 1), new Int32Array(CELLS + 1), new Int32Array(CELLS + 1)] as const
  private readonly order = [new Int32Array(CAPACITY), new Int32Array(CAPACITY), new Int32Array(CAPACITY)] as const
  private readonly fill = new Int32Array(CELLS)
  /** How many cells away the closest body of each side stands. Lets a search skip everything that is empty. */
  private readonly away = [new Uint8Array(CELLS), new Uint8Array(CELLS), new Uint8Array(CELLS)] as const
  /** Strength per cell of the two armies, without whoever guards a place. */
  readonly weight = [new Float32Array(CELLS), new Float32Array(CELLS)] as const
  private readonly fine = new Int32Array(W * H); private readonly fineNext = new Int32Array(CAPACITY)
  // ---- shots on their way
  private readonly due = new Int32Array(SLOTS).fill(-1)
  private readonly hNext = new Int32Array(HITS); private readonly hFoe = new Int32Array(HITS); private readonly hGen = new Uint16Array(HITS)
  private readonly hGun = new Uint16Array(HITS); private readonly hSide = new Uint8Array(HITS); private readonly hDuty = new Uint8Array(HITS); private readonly hPost = new Int8Array(HITS)
  private readonly hX = new Float32Array(HITS); private readonly hY = new Float32Array(HITS); private readonly hDamage = new Float32Array(HITS); private readonly hRaze = new Float32Array(HITS)
  private readonly hMark = new Int32Array(HITS)
  private hFree: Int32Array = new Int32Array(HITS); private hLeft = HITS
  readonly log: ShotLog = { count: 0, size: LOG, data: new Float32Array(LOG * SHOT_FIELDS) }
  /** The shots of buildings. */
  readonly heavy: ShotLog = { count: 0, size: HEAVY_LOG, data: new Float32Array(HEAVY_LOG * SHOT_FIELDS) }
  /** Shares of the last step for the checks: how many had something to shoot at. */
  firing = 0
  shots = 0
  /** Rank of whoever is firing right now, for the picture. */
  grade = 0
  /** Number of the gun behind the harm being done right now, -1 when it is none, and what every gun and every kind of troops of the two
   * armies has done so far. For the review after the battle; nothing in here changes a battle. */
  striker = -1
  readonly tally = { kills: new Uint32Array(GUNS.length * 2), harm: new Float64Array(GUNS.length * 2), siege: new Float64Array(GUNS.length * 2), made: new Uint32Array(UNITS.length * 2), lost: new Uint32Array(UNITS.length * 2) }
  /** How many of each side are still unseen. */
  readonly hidden: [number, number, number] = [0, 0, 0]

  constructor(private readonly battle: Battle) {
    for (let i = 0; i < HITS; i++) this.hFree[i] = HITS - 1 - i
  }

  // ---- coming and going ------------------------------------------------------------------
  spawn(unit: string | number, side: Owner, x: number, y: number, duty = FRONT, post = -1, crew = 0, special = 0, rank = 0): number {
    const type = typeof unit === 'number' ? unit : unitIndex.get(unit)!, def = UNITS[type], { battle } = this, own = side === NEUTRAL ? null : battle.sides[side]
    const i = this.free.pop() ?? (this.top < CAPACITY ? this.top++ : -1)
    if (i < 0) return -1
    x = Math.max(.6, Math.min(W - .6, x)); y = Math.max(.6, Math.min(H - .6, y))
    this.x[i] = this.px[i] = x; this.y[i] = this.py[i] = y
    this.max[i] = this.hp[i] = def.hp * RANK_HP[rank] * (own ? own.mods.hp * own.arms[ARMOR[type]] : 1)
    this.type[i] = type; this.side[i] = side; this.alive[i] = 1; this.gen[i]++; this.rank[i] = rank; this.lit[i] = 0
    // Whoever comes out of a place to defend it has been seen going in.
    this.veiled[i] = own?.gifted && own.race.gift.kind === 'veil' && def.race === own.race.id && duty !== HOLD ? 1 : 0
    this.heading[i] = side === 1 ? Math.PI : 0
    this.fired[i] = this.hurtAt[i] = -9; this.aiming[i] = 0; this.slow[i] = 0
    this.duty[i] = duty; this.post[i] = post; this.crew[i] = crew; this.special[i] = special
    this.target[i] = -1; this.mark[i] = -1; this.shoveX[i] = this.shoveY[i] = 0
    this.cool[i] = battle.random() * def.guns[0].every; this.cool2[i] = def.guns[1] ? battle.random() * def.guns[1].every : 0
    this.lane[i] = this.laneAt(x, y)
    if (own) { own.count++; own.power += this.strength(i); this.tally.made[side * UNITS.length + type]++ }
    return i
  }
  /** What somebody counts in riflemen, with the gear he wears. */
  strength(i: number) { return UNITS[this.type[i]].power * RANK_WORTH[this.rank[i]] }
  /** Any lane, or one of the closest road for somebody who is under way already. */
  private laneAt(x: number, y: number) {
    const { field, random } = this.battle, { lanes, way, road, half } = field, c = (y | 0) * W + (x | 0), dice = random()
    if (half.length < 2 || way[c] < .12 || way[c] > .88) return Math.floor(dice * lanes.length)
    const own = lanes.flatMap((lane, k) => lane.road === road[c] ? [k] : [])
    return own[Math.floor(dice * own.length)]
  }
  /** From now on somebody belongs to the main army. */
  toFront(i: number) { this.duty[i] = FRONT; this.post[i] = -1; this.crew[i] = 0; this.lane[i] = this.laneAt(this.x[i], this.y[i]) }
  /** Takes a body off the field without a fight: it goes inside a place. */
  remove(i: number) {
    const side = this.side[i]
    this.alive[i] = 0; this.free.push(i)
    if (side !== NEUTRAL) { const own = this.battle.sides[side]; own.count--; own.power = own.count ? own.power - this.strength(i) : 0 }
  }
  /** The fallen are cleared after everybody has moved, so nobody profits from standing early in the list. */
  sweep() {
    for (let i = 0; i < this.top; i++) if (this.alive[i] && this.hp[i] <= 0) {
      this.battle.fell(i, UNITS[this.type[i]])
      this.remove(i)
    }
    while (this.top > 0 && !this.alive[this.top - 1]) this.top--
    if (this.free.length) this.free = this.free.filter(i => i < this.top)
  }
  heal(side: number, share: number) {
    for (let i = 0; i < this.top; i++) if (this.alive[i] && this.side[i] === side) this.hp[i] = Math.min(this.max[i], this.hp[i] + this.max[i] * share)
  }

  // ---- lookups ---------------------------------------------------------------------------
  private cell(i: number) { return Math.min(GH - 1, (this.y[i] / CELL) | 0) * GW + Math.min(GW - 1, (this.x[i] / CELL) | 0) }
  index() {
    const { x, y, alive, side, type, duty, veiled, hidden, fine, fineNext, start, order, fill, weight, top } = this, { open, cores } = this.battle.field
    for (const s of start) s.fill(0)
    weight[0].fill(0); weight[1].fill(0); fine.fill(-1); hidden[0] = hidden[1] = 0
    for (let i = 0; i < top; i++) {
      if (!alive[i]) continue
      const c = this.cell(i), s = side[i], f = Math.min(H - 1, y[i] | 0) * W + Math.min(W - 1, x[i] | 0)
      start[s][c + 1]++
      hidden[s] += veiled[i]
      // The towers of the front and the tactics look at the open field and at whoever comes close to their base; what
      // happens further out is up to the troops there. Whoever still waits at home is out of their sight.
      if (s < 2 && !veiled[i] && duty[i] !== HOLD && duty[i] !== MUSTER && (open[f] || (x[i] - cores[1 - s][0]) ** 2 + (y[i] - cores[1 - s][1]) ** 2 < YARD * YARD)) weight[s][c] += Math.sqrt(UNITS[type[i]].power)
      fineNext[i] = fine[f]; fine[f] = i
    }
    for (let s = 0; s < 3; s++) {
      const from = start[s], list = order[s]
      for (let c = 0; c < CELLS; c++) { from[c + 1] += from[c]; fill[c] = from[c] }
      for (let i = 0; i < top; i++) if (alive[i] && side[i] === s) list[fill[this.cell(i)]++] = i
      // Two sweeps, one from each corner, give the exact distance in cells.
      const away = this.away[s]
      for (let c = 0; c < CELLS; c++) {
        let d = from[c + 1] > from[c] ? 0 : 99
        const gx = c % GW
        if (d) {
          if (gx) d = Math.min(d, away[c - 1] + 1)
          if (c >= GW) { d = Math.min(d, away[c - GW] + 1); if (gx) d = Math.min(d, away[c - GW - 1] + 1); if (gx < GW - 1) d = Math.min(d, away[c - GW + 1] + 1) }
        }
        away[c] = d
      }
      for (let c = CELLS - 1; c >= 0; c--) {
        let d = away[c]
        if (!d) continue
        const gx = c % GW
        if (gx < GW - 1) d = Math.min(d, away[c + 1] + 1)
        if (c < CELLS - GW) { d = Math.min(d, away[c + GW] + 1); if (gx) d = Math.min(d, away[c + GW - 1] + 1); if (gx < GW - 1) d = Math.min(d, away[c + GW + 1] + 1) }
        away[c] = d
      }
    }
  }
  /** Whether a body or tower with this duty at this place fights that body. The other one is never of the same side. */
  private hostile(duty: number, post: number, j: number) {
    const other = this.duty[j]
    if (duty === GUARD || duty === HOLD) return other === RAID && this.post[j] === post
    if (other === GUARD || other === HOLD) return duty === RAID && this.post[j] === post
    return true
  }
  /** Calls back for every enemy around a spot, row by row, or in the opposite order. Matters to whoever stops before the end. */
  private around(side: number, duty: number, post: number, x: number, y: number, r: number, visit: (j: number, d: number) => boolean | void, back = false) {
    const x0 = Math.max(0, ((x - r - 1.5) / CELL) | 0), x1 = Math.min(GW - 1, ((x + r + 1.5) / CELL) | 0), y0 = Math.max(0, ((y - r - 1.5) / CELL) | 0), y1 = Math.min(GH - 1, ((y + r + 1.5) / CELL) | 0)
    for (let e = 0; e < 3; e++) {
      if (e === side) continue
      const from = this.start[e], list = this.order[e]
      for (let m = y0; m <= y1; m++) for (let n = x0; n <= x1; n++) for (let c = back ? (y0 + y1 - m) * GW + x0 + x1 - n : m * GW + n, k = from[c]; k < from[c + 1]; k++) {
        const j = list[k]
        if (!this.alive[j] || this.hp[j] <= 0 || !this.hostile(duty, post, j)) continue
        const d = Math.hypot(this.x[j] - x, this.y[j] - y) - UNITS[this.type[j]].r
        if (d < r && visit(j, Math.max(0, d)) === false) return
      }
    }
  }
  /** The most tempting enemy a gun can hit from a spot, or -1. For troops the main army is out of sight from the country next
   * to the battlefield and the other way round, as if there were `ridges` everywhere; towers see both. */
  nearest(side: number, duty: number, post: number, x: number, y: number, sight: number, gun: number, ridges = false): number {
    const gx = Math.max(0, Math.min(GW - 1, (x / CELL) | 0)), gy = Math.max(0, Math.min(GH - 1, (y / CELL) | 0)), rings = Math.ceil(sight / CELL)
    const first = side === 0 ? 1 : 0, last = side === NEUTRAL ? 1 : duty === RAID ? 2 : 1 - side
    let empty = 99
    for (let e = first; e <= last; e++) if (e !== side) empty = Math.min(empty, this.away[e][gy * GW + gx])
    if (empty > rings) return -1
    const def = GUNS[gun], taste = TASTE[gun], strict = duty === GUARD || duty === HOLD, { open } = this.battle.field, here = open[Math.min(H - 1, y | 0) * W + Math.min(W - 1, x | 0)]
    let best = -1, near = Infinity, found = 99
    const limit = sight * sight
    for (let ring = empty; ring <= rings && ring <= found + 1; ring++) {
      const y0 = Math.max(0, gy - ring), y1 = Math.min(GH - 1, gy + ring)
      for (let cy = y0; cy <= y1; cy++) {
        const step = cy === gy - ring || cy === gy + ring || !ring ? 1 : ring * 2
        for (let cx = gx - ring; cx <= gx + ring; cx += step) {
          if (cx < 0 || cx >= GW) continue
          const c = cy * GW + cx
          for (let e = first; e <= last; e++) {
            if (e === side) continue
            const from = this.start[e], list = this.order[e]
            for (let k = from[c], end = from[c + 1]; k < end; k++) {
              const j = list[k], kind = ARMOR[this.type[j]]
              if (kind === 2 ? def.prey === 'ground' : def.prey === 'air') continue
              const dx = this.x[j] - x, dy = this.y[j] - y, d = dx * dx + dy * dy
              if (d > limit) continue
              const score = d * taste[kind]
              if (score >= near || this.hp[j] <= 0 || !this.alive[j] || this.veiled[j] && d > SPOT) continue
              const other = this.duty[j]
              if (ridges && (duty === FRONT) !== (other === FRONT) && open[Math.min(H - 1, this.y[j] | 0) * W + Math.min(W - 1, this.x[j] | 0)] !== here) continue
              if (strict ? other !== RAID || this.post[j] !== post : (other === GUARD || other === HOLD) && (duty !== RAID || this.post[j] !== post)) continue
              near = score; best = j
            }
          }
        }
      }
      if (best >= 0 && found === 99) found = ring
    }
    return best
  }
  /** The thickest crowd of a side's enemies in reach of a spot. */
  densest(side: Side, x: number, y: number, reach: number): [x: number, y: number, weight: number] | null {
    const crowd = this.weight[1 - side], [ox, oy] = this.battle.field.cores[side]
    let best = 0, at = -1
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
      const i = gy * GW + gx
      if (!crowd[i]) continue
      const cx = (gx + .5) * CELL, cy = (gy + .5) * CELL
      if ((cx - x) ** 2 + (cy - y) ** 2 > reach * reach) continue
      let v = crowd[i]
      if (gx) v += crowd[i - 1] * .5
      if (gx < GW - 1) v += crowd[i + 1] * .5
      if (gy) v += crowd[i - GW] * .5
      if (gy < GH - 1) v += crowd[i + GW] * .5
      // Trouble close to home comes first, also between two crowds of the same size.
      const home = Math.hypot(cx - ox, cy - oy)
      v *= 1 + Math.max(0, 34 - home) * .03 - home * 1e-5
      if (v > best) { best = v; at = i }
    }
    return at < 0 ? null : [(at % GW + .5) * CELL, (Math.floor(at / GW) + .5) * CELL, best]
  }

  /** Where a crowd will be some seconds from now if it walks on like this. */
  ahead(side: Side, x: number, y: number, r: number, seconds: number): [x: number, y: number] {
    let n = 0, vx = 0, vy = 0
    for (let i = 0; i < this.top; i++) if (this.alive[i] && this.side[i] === side && Math.abs(this.x[i] - x) < r && Math.abs(this.y[i] - y) < r) { n++; vx += this.x[i] - this.px[i]; vy += this.y[i] - this.py[i] }
    return n ? [x + vx / n / STEP * seconds, y + vy / n / STEP * seconds] : [x, y]
  }

  // ---- shooting --------------------------------------------------------------------------
  private record(x: number, y: number, h: number, tx: number, ty: number, th: number, delay: number, flight: number, gun: number, side: number, type: number, struct: number) {
    const log = type === -1 ? this.heavy : this.log, at = (log.count++ % log.size) * SHOT_FIELDS, { data } = log
    data[at] = x; data[at + 1] = y; data[at + 2] = h; data[at + 3] = tx; data[at + 4] = ty; data[at + 5] = th
    data[at + 6] = this.battle.time + delay; data[at + 7] = flight; data[at + 8] = gun; data[at + 9] = side; data[at + 10] = type; data[at + 11] = struct
  }
  /** Sends one shot on its way. `foe` is a body or -1, `mark` a building or null. */
  shoot(gun: number, side: number, duty: number, post: number, x: number, y: number, h: number, type: number, foe: number, mark: Struct | null, tx: number, ty: number, power: number, raze: number, spread = STEP) {
    const def = GUNS[gun], d = Math.hypot(tx - x, ty - y), flight = def.speed ? Math.max(.08, d / def.speed) : 0
    this.shots++
    // The crews of towers aim ahead of whoever is on the march.
    if (def.blind && foe >= 0 && type === -1) { const ahead = Math.min(2.4, flight) / STEP * .9; tx += (this.x[foe] - this.px[foe]) * ahead; ty += (this.y[foe] - this.py[foe]) * ahead }
    if (this.battle.drawing) {
      const th = foe >= 0 ? isAir[this.type[foe]] ? FLY : Math.min(1.6, .35 + UNITS[this.type[foe]].r) : mark ? 1.3 : .15
      // Whoever is running will be a little farther on when it arrives.
      const lead = foe >= 0 && flight > .2 && !def.blind ? flight / STEP * .7 : 0
      // What goes through is drawn all the way to its end.
      const on = def.pierce && foe >= 0 && d > .1 ? def.pierce / d : 0
      this.record(x, y, h, tx + (lead && (this.x[foe] - this.px[foe]) * lead) + (tx - x) * on, ty + (lead && (this.y[foe] - this.py[foe]) * lead) + (ty - y) * on, th + (on && (th - h) * on * .3), Math.random() * spread, flight, gun, side, type, (mark ? 1 : 0) + this.grade * 2)
    }
    this.queue(gun, side, duty, post, def.blind ? -1 : foe, mark, tx, ty, power, raze, flight)
    // It does not stop at the first one it meets.
    if (def.pierce && foe >= 0 && d > .1) for (let k = 1, r = (def.splash ?? .6) * 1.7; k * r <= def.pierce; k++) this.queue(gun, side, duty, post, -1, null, tx + (tx - x) / d * k * r, ty + (ty - y) / d * k * r, power * .7, 0, flight)
  }
  /** Notes down who will be hit, and when. */
  private queue(gun: number, side: number, duty: number, post: number, foe: number, mark: Struct | null, tx: number, ty: number, power: number, raze: number, flight: number) {
    if (!this.hLeft) return
    const n = this.hFree[--this.hLeft], slot = (this.battle.ticks + Math.min(SLOTS - 1, Math.max(1, Math.round(flight / STEP)))) % SLOTS
    this.hNext[n] = this.due[slot]; this.due[slot] = n
    this.hFoe[n] = foe; this.hGen[n] = foe >= 0 ? this.gen[foe] : 0; this.hGun[n] = gun; this.hSide[n] = side; this.hDuty[n] = duty; this.hPost[n] = post
    this.hX[n] = tx; this.hY[n] = ty; this.hDamage[n] = power; this.hRaze[n] = raze; this.hMark[n] = mark ? mark.id : -1
  }
  /** Fires a gun with everything it does at once: volleys spread out, chains leap on. */
  fire(gun: number, side: number, duty: number, post: number, x: number, y: number, h: number, type: number, foe: number, mark: Struct | null, power: number, raze = power, spread = STEP) {
    const def = GUNS[gun], tx = foe >= 0 ? this.x[foe] : mark!.x, ty = foe >= 0 ? this.y[foe] : mark!.y
    if (def.volley && foe >= 0) {
      let left = def.volley
      const wide = 2.6 + (def.splash ?? 0) + def.volley * .12
      // Half of them pick from the front ranks, half from the back, whichever side of the map they come from.
      this.around(side, duty, post, tx, ty, wide, j => {
        if (isAir[this.type[j]] ? def.prey === 'ground' : def.prey === 'air') return
        this.shoot(gun, side, duty, post, x, y, h, type, j, null, this.x[j], this.y[j], power, raze, .3)
        return --left > 0
      }, this.battle.random() < .5)
      for (let k = 0; left > 0 && k < def.volley; k++, left--) this.shoot(gun, side, duty, post, x, y, h, type, foe, null, tx, ty, power, raze, .3)
      return
    }
    if (def.volley) {
      for (let k = 0; k < def.volley; k++) this.shoot(gun, side, duty, post, x, y, h, type, -1, mark, tx, ty, power, raze, .3)
      return
    }
    this.shoot(gun, side, duty, post, x, y, h, type, foe, mark, tx, ty, power, raze, spread)
    if (def.chain && foe >= 0) {
      const seen = [foe]
      let cx = tx, cy = ty, last = foe, strength = power
      for (let k = 0; k < def.chain; k++) {
        let next = -1, near = 5.5
        this.around(side, duty, post, cx, cy, 5.5, (j, d) => { if (d < near && !seen.includes(j) && !(isAir[this.type[j]] && def.prey === 'ground')) { near = d; next = j } })
        if (next < 0) break
        seen.push(next); strength *= .8
        this.shoot(gun, side, duty, post, cx, cy, isAir[this.type[last]] ? FLY : 1, -2, next, null, this.x[next], this.y[next], strength, raze, STEP)
        cx = this.x[next]; cy = this.y[next]; last = next
      }
    }
  }
  /** Writes harm down to the gun that did it. */
  credit(by: number, amount: number, body: boolean, fatal = false) {
    if (by > 1 || this.striker < 0) return
    const at = by * GUNS.length + this.striker, { harm, siege, kills } = this.tally
    if (body) { harm[at] += amount; if (fatal) kills[at]++ } else siege[at] += amount
  }
  /** Returns the damage that got through. `by` is the side it comes from. */
  hurt(j: number, amount: number, gun?: Gun, by = NEUTRAL as number) {
    if (this.side[j] < 2) amount *= 1 - this.battle.sides[this.side[j] as Side].cover
    const { time } = this.battle, own = by < 2 ? this.battle.sides[by as Side] : null
    if (gun?.vs) amount *= gun.vs[UNITS[this.type[j]].armor] ?? 1
    if (own?.gifted && own.race.gift.kind === 'focus') {
      const { step, top } = own.race.gift, lit = this.lit[j] = kindle(this.lit[j], time - this.litAt[j]), extra = Math.min(top, lit - 1)
      this.litAt[j] = time
      amount *= 1 + step * own.zeal * extra
      if (extra > own.heat * top) own.heat = extra / top
    }
    amount *= this.battle.shelter(j)
    if (by < 2 && this.hp[j] > 0) this.credit(by, Math.min(this.hp[j], amount), true, this.hp[j] <= amount)
    this.hp[j] -= amount
    this.hurtAt[j] = time; this.veiled[j] = 0
    if (gun?.slow) { this.slow[j] = this.battle.time + gun.slow[1]; this.slowBy[j] = gun.slow[0] }
    return amount
  }
  burst(gun: Gun | undefined, side: number, duty: number, post: number, x: number, y: number, r: number, damage: number, raze: number, prey: Gun['prey'] = 'both') {
    this.around(side, duty, post, x, y, r, (j, d) => {
      if (isAir[this.type[j]] ? prey === 'ground' : prey === 'air') return
      this.hurt(j, damage * (1 - .45 * d / r), gun, side)
    })
    if (raze && prey !== 'air') this.battle.shake(side, duty, post, x, y, r, raze * (gun?.vs?.building ?? 1))
  }
  /** Everything that arrives in this step. */
  land() {
    const slot = this.battle.ticks % SLOTS
    let n = this.due[slot]
    this.due[slot] = -1
    while (n >= 0) {
      const def = GUNS[this.hGun[n]], foe = this.hFoe[n], side = this.hSide[n], duty = this.hDuty[n], post = this.hPost[n], damage = this.hDamage[n], raze = this.hRaze[n]
      this.striker = this.hGun[n]
      const there = foe >= 0 && this.alive[foe] && this.gen[foe] === this.hGen[n]
      let x = this.hX[n], y = this.hY[n]
      if (there) { x = this.x[foe]; y = this.y[foe] }
      const mark = this.hMark[n] >= 0 ? this.battle.structById(this.hMark[n]) : undefined
      if (mark?.alive) this.battle.batter(mark, raze * (def.vs?.building ?? 1), side)
      if (def.splash) this.burst(def, side, duty, post, x, y, def.splash, damage, mark ? 0 : raze, def.prey)
      else if (there) this.hurt(foe, damage, def, side)
      if (def.pool) this.battle.pools.push({ x, y, r: def.pool[0], side, duty, post, dps: def.pool[2] * damage / def.damage, until: this.battle.time + def.pool[1] })
      this.hFree[this.hLeft++] = n
      n = this.hNext[n]
    }
    this.striker = -1
  }

  // ---- one step for everybody ------------------------------------------------------------
  move() {
    const { battle, x, y, px, py, hp, type: types, side: sides, alive, heading, target, tgen, gen, mark, cool, cool2, duty: duties, post: posts, slow, slowBy, fine, fineNext, aiming, fired, shoveX, shoveY, rank: ranks, veiled } = this
    const { field, sides: armies, ticks, time } = battle, { rock, open, way, road, aside, half, lanes, cores } = field
    const rates = [0, 0, 1], powers = [0, 0, 1], speeds = [0, 0, 1], reaches = [0, 0, 1], salvos = [false, false, false], razes = [0, 0, 1]
    for (const own of armies) {
      const { mods, side } = own, rage = time < own.frenzyUntil ? own.frenzyBy : 0
      rates[side] = mods.haste * (1 + rage) * (time < own.pulseUntil ? 1 + own.pulseBy : 1); powers[side] = mods.damage * (1 + own.edge); speeds[side] = mods.speed * (rage ? 1.25 : 1)
      reaches[side] = mods.reach + own.sightline; salvos[side] = own.salvo; razes[side] = powers[side] * mods.siege
    }
    const { haste, sight } = battle.sky
    for (const side of [0, 1, 2]) { rates[side] *= haste; reaches[side] *= sight }
    let firing = 0
    for (let i = 0; i < this.top; i++) {
      if (!alive[i]) continue
      const type = types[i], def = UNITS[type], side = sides[i], knack = side < 2 ? armies[side].arms[ARMOR[type]] : 1, duty = duties[i], post = posts[i], air = isAir[type], melee = isMelee[type], gun = FIRST[type], weapon = def.guns[0]
      px[i] = x[i]; py[i] = y[i]
      const reach = melee ? weapon.range : weapon.range * reaches[side]
      let foe = target[i], struct: Struct | undefined = mark[i] >= 0 ? battle.structById(mark[i]) : undefined
      if (foe >= 0 && (!alive[foe] || gen[foe] !== tgen[i] || hp[foe] <= 0)) foe = target[i] = -1
      if (struct && !struct.alive) struct = undefined
      if (!struct) mark[i] = -1
      // Everybody looks around a few times a second, and at once when the last target has gone.
      if ((ticks + i) % 8 === 0 || (foe < 0 && !struct && (ticks + i) % 3 === 0)) {
        foe = this.nearest(side, duty, post, x[i], y[i], melee ? SIGHT[type] : reach + 4, gun, true)
        struct = undefined
        if (weapon.prey !== 'air') {
          const near = battle.nearestStruct(side, duty, post, x[i], y[i], melee ? 7 : reach + 3)
          // Troops come first, unless a building is in reach and nobody else is.
          if (near && (foe < 0 || Math.hypot(x[foe] - x[i], y[foe] - y[i]) > reach + def.r + UNITS[types[foe]].r && battle.gap(near, x[i], y[i]) <= reach + def.r)) { struct = near; foe = -1 }
        }
        target[i] = foe; mark[i] = struct ? struct.id : -1
        if (foe >= 0) tgen[i] = gen[foe]
      }
      const chilled = time < slow[i], speed = def.speed * speeds[side] * (chilled ? 1 - slowBy[i] : 1), rate = rates[side] * (chilled ? .82 : 1) * STEP
      if (cool[i] > 0) cool[i] -= rate
      let vx = 0, vy = 0, busy = 0, walled = false, apart = 99
      if (foe >= 0 || struct) {
        const tx = foe >= 0 ? x[foe] : struct!.x, ty = foe >= 0 ? y[foe] : struct!.y, dx = tx - x[i], dy = ty - y[i], far = Math.sqrt(dx * dx + dy * dy) || .01
        const gap = apart = foe >= 0 ? far - def.r - UNITS[types[foe]].r : battle.gap(struct!, x[i], y[i]) - def.r
        heading[i] = Math.atan2(dy, dx)
        if (gap <= reach) {
          busy = 1; firing++
          const high = air ? FLY : .4 + def.r * 1.15
          this.grade = ranks[i]
          if (cool[i] <= 0) {
            // The first shot out of the dark hits hardest, and gives its owner away.
            const bite = weapon.damage * RANK_DAMAGE[ranks[i]] * (veiled[i] ? VEIL.first * armies[side].zeal : 1) * knack
            cool[i] = weapon.every * (.92 + battle.random() * .16); fired[i] = time; veiled[i] = 0
            this.fire(gun, side, duty, post, x[i], y[i], high, type, foe, struct ?? null, bite * powers[side], bite * razes[side])
          }
          if (salvos[side] && !melee) {
            const bite = weapon.damage * RANK_DAMAGE[ranks[i]] * 2 * knack
            fired[i] = time
            this.fire(gun, side, duty, post, x[i], y[i], high, type, foe, struct ?? null, bite * powers[side], bite * razes[side], .16)
          }
          // Shooters keep walking until they stand where they like it, so the ranks behind get their shot as well, and
          // give ground when somebody comes too close: that keeps a stretch of open field between the lines.
          // Whoever is after a place never settles down in front of its turrets: they walk in on them while they shoot.
          const like = melee ? .5 : struct && duty === RAID ? .3 : .74 + (i * 37 % 31) / 31 * .22
          if (gap > reach * like) { vx = dx / far * speed * (melee ? .6 : .5); vy = dy / far * speed * (melee ? .6 : .5) }
          else if (!melee && gap < reach * .5 && duty === FRONT) { vx = -dx / far * speed * .42; vy = -dy / far * speed * .2 }
        } else {
          vx = dx / far * speed; vy = dy / far * speed
          // Nobody runs into a wall because there is somebody behind it: then the way leads on.
          if (!air) for (let d = .9; !walled && d < 3; d += .9) walled = rock[(Math.max(0, Math.min(H - 1, y[i] + dy / far * d)) | 0) * W + (Math.max(0, Math.min(W - 1, x[i] + dx / far * d)) | 0)] > 0
        }
      }
      const second = def.guns[1]
      if (second) {
        if (cool2[i] > 0) cool2[i] -= rate
        else if (busy || melee && apart <= second.range * reaches[side]) {
          // Whoever fights with its fists throws something on the way in.
          const bite = second.damage * RANK_DAMAGE[ranks[i]] * knack
          cool2[i] = second.every * (.92 + battle.random() * .16); this.grade = ranks[i]
          if (!busy) fired[i] = time
          this.fire(gun + 1, side, duty, post, x[i], y[i], air ? FLY : .8 + def.r * 1.4, type, foe, struct ?? null, bite * powers[side], bite * razes[side])
        }
      }
      aiming[i] = busy
      const spot = Math.min(H - 1, y[i] | 0) * W + Math.min(W - 1, x[i] | 0)
      // Whoever is on the way to a place shoots back at the main army without stopping for it.
      const onward = foe >= 0 && post >= 0 && duties[foe] === FRONT && (duty === RAID || duty === RELIEF) && (field.spots[post].x - x[i]) ** 2 + (field.spots[post].y - y[i]) ** 2 > WATCH * WATCH
      if (foe < 0 && !struct || onward || walled) {
        // ---- nothing to shoot at: go where the duty calls
        const c = spot * 2
        if (duty === FRONT) {
          const lag = side ? way[spot] - battle.front : battle.front - way[spot], pace = speed * (HASTE + RUN * Math.max(0, Math.min(1, lag * 6 - .5)))
          if (air) {
            // Fliers keep to a lane as well, but nothing stands in their way.
            const goal = cores[1 - side], left = Math.hypot(goal[0] - x[i], goal[1] - y[i]), { road: r, off } = lanes[this.lane[i]]
            let ax: number, ay: number
            if (left > 28) [ax, ay] = field.at(way[spot] + (side ? -.08 : .08), off * Math.min(1, left / 40), r)
            else { const [nx, ny] = field.ahead[1 - side], wide = off * (side ? -.4 : .4); ax = goal[0] + ny * wide; ay = goal[1] - nx * wide }
            const d = Math.hypot(ax - x[i], ay - y[i]) || 1
            vx = (ax - x[i]) / d * pace; vy = (ay - y[i]) / d * pace
          } else {
            // Everybody follows a lane a few steps to one side of it, so the army fills the whole width instead of queueing up.
            const flow = field.lane(side, this.lane[i]), off = ((i * 61 % 97) / 97 - .5) * 6.4
            const s = (Math.max(0, Math.min(H - 1, (y[i] - flow[c] * off) | 0)) * W + Math.max(0, Math.min(W - 1, (x[i] + flow[c + 1] * off) | 0))) * 2
            let shut = rock[s >> 1] || !flow[s] && !flow[s + 1]
            for (let d = .9; !shut && d < 3; d += .9) shut = rock[(Math.max(0, Math.min(H - 1, y[i] + flow[s + 1] * d)) | 0) * W + (Math.max(0, Math.min(W - 1, x[i] + flow[s] * d)) | 0)] > 0
            const from = shut ? c : s
            vx = flow[from] * pace; vy = flow[from + 1] * pace
          }
        } else {
          let gx: number, gy: number, room: number, flow: Float32Array | null = null
          if (duty === MUSTER) {
            const goal = battle.contest.goalOf(this.crew[i]);
            [gx, gy] = field.rallyAt(side, goal); room = 2 + (i % 17) * .35; flow = field.rally(side, goal)
          } else {
            // Defenders stand around the place in a wide ring, so whatever they guard stays in sight; attackers step into it, and whoever moves in walks up to the door.
            const site = field.spots[post], a = i * 2.399, ring = RING * (duty === RELIEF ? .42 : duty === RAID ? .52 + i % 5 * .08 : .68 + i * 7 % 11 * .05)
            gx = site.x + Math.cos(a) * ring; gy = site.y + Math.sin(a) * ring; room = .5
            if (Math.hypot(site.x - x[i], site.y - y[i]) > 11) flow = field.site(post)
          }
          const dx = gx - x[i], dy = gy - y[i], d = Math.hypot(dx, dy)
          if (d > room) {
            // On the road everybody keeps step, so a troop arrives together; fliers stay behind the ridges as well.
            if (flow && d > 5 && (!air || post >= 0) && (flow[c] || flow[c + 1])) { const pace = post >= 0 ? MARCH * speeds[side] : speed; vx = flow[c] * pace; vy = flow[c + 1] * pace } else { const pace = Math.min(speed, d * 3) / d; vx = dx * pace; vy = dy * pace }
          }
        }
        if (!busy && (vx || vy)) heading[i] = Math.atan2(vy, vx)
      } else if ((duty === GUARD || duty === HOLD) && !busy) {
        // Defenders do not chase anybody across the map.
        const site = field.spots[post]
        if (Math.hypot(x[i] - site.x, y[i] - site.y) > WATCH) { target[i] = -1; mark[i] = -1; vx = vy = 0 }
      }

      // Fliers of the main army do not drift off over the cliffs.
      if (air && duty === FRONT && !open[spot]) {
        const over = Math.abs(aside[spot]) - half[road[spot]]
        if (over > 0) { const [ax, ay] = field.at(way[spot], 0, road[spot]), d = Math.hypot(ax - x[i], ay - y[i]) || 1, push = Math.min(1.2, over * .4) * speed / d; vx += (ax - x[i]) * push; vy += (ay - y[i]) * push }
      }

      // ---- everyone needs elbow room; every other step is enough to look for it
      let sx = shoveX[i], sy = shoveY[i]
      if ((ticks + i) & 1) {
        let near = 0
        sx = sy = 0
        const fx = x[i] | 0, fy = y[i] | 0, wide = def.r > .75 ? 2 : 1, roomy = air ? 1.5 : 1.26
        for (let cy = Math.max(0, fy - wide); cy <= Math.min(H - 1, fy + wide) && near < 10; cy++) for (let cx = Math.max(0, fx - wide); cx <= Math.min(W - 1, fx + wide) && near < 10; cx++) {
          for (let j = fine[cy * W + cx]; j >= 0 && near < 10; j = fineNext[j]) {
            if (j === i || !alive[j]) continue
            const kind = types[j]
            if (isAir[kind] !== air) continue
            const other = UNITS[kind].r, dx = x[i] - x[j], dy = y[i] - y[j], gap = (def.r + other) * roomy, d2 = dx * dx + dy * dy
            if (d2 >= gap * gap) continue
            near++
            const d = Math.sqrt(d2) || .01, push = (gap - d) / d, mine = other / (def.r + other)
            // Two bodies on the same spot part by index instead of by chance.
            sx += (d2 > 1e-6 ? dx : i > j ? .01 : -.01) * push * mine; sy += (d2 > 1e-6 ? dy : (i & 1) ? .01 : -.01) * push * mine
            // The big ones part the crowd.
            if (def.r > .75 && other < .6) { x[j] = Math.max(.5, Math.min(W - .5, x[j] - dx * push * .3)); y[j] = Math.max(.5, Math.min(H - .5, y[j] - dy * push * .3)) }
          }
        }
        const limit = .17, sd = Math.sqrt(sx * sx + sy * sy)
        if (sd > limit) { sx *= limit / sd; sy *= limit / sd }
        shoveX[i] = sx; shoveY[i] = sy
      }
      let nx = x[i] + vx * STEP + sx, ny = y[i] + vy * STEP + sy
      if (!air) {
        for (const s of battle.structsNear(nx, ny)) {
          // Giants step over their own buildings.
          if (def.giant && s.side === side && s.kind !== 'core') continue
          const dx = nx - s.x, dy = ny - s.y, gap = s.r * .92 + def.r * .7
          if (Math.abs(dx) > gap || Math.abs(dy) > gap) continue
          const d = Math.sqrt(dx * dx + dy * dy)
          if (d < gap && d > .01) {
            // Slide around the corner that leads onwards. Whoever walks straight into it keeps to a side of his own.
            const cross = vx * -dy + vy * dx, turn = Math.abs(cross) < speed * d * .3 ? i & 1 ? 1 : -1 : cross > 0 ? 1 : -1
            nx = s.x + dx / d * gap - dy / d * turn * speed * STEP * .75; ny = s.y + dy / d * gap + dx / d * turn * speed * STEP * .75
          }
        }
        if (nx < .5 || ny < .5 || nx >= W - .5 || ny >= H - .5 || rock[(ny | 0) * W + (nx | 0)]) {
          nx = Math.max(.5, Math.min(W - .51, nx)); ny = Math.max(.5, Math.min(H - .51, ny))
          const cx = x[i] | 0, cy = y[i] | 0
          if (rock[(ny | 0) * W + (nx | 0)]) {
            if (!rock[cy * W + (nx | 0)]) ny = y[i]
            else if (!rock[(ny | 0) * W + cx]) nx = x[i]
            else if (rock[cy * W + cx]) [nx, ny] = this.unstick(x[i], y[i])
            else { nx = x[i]; ny = y[i] }
          }
        }
      } else { nx = Math.max(.5, Math.min(W - .5, nx)); ny = Math.max(.5, Math.min(H - .5, ny)) }
      x[i] = nx; y[i] = ny
    }
    this.firing = firing
  }
  private unstick(x: number, y: number): [number, number] {
    const { rock } = this.battle.field
    for (let r = .7; r < 6; r += .7) for (let a = 0; a < 8; a++) {
      const nx = x + Math.cos(a * Math.PI / 4) * r, ny = y + Math.sin(a * Math.PI / 4) * r
      if (nx > .5 && ny > .5 && nx < W - .5 && ny < H - .5 && !rock[(ny | 0) * W + (nx | 0)]) return [x + (nx - x) * Math.min(1, .5 / r), y + (ny - y) * Math.min(1, .5 / r)]
    }
    return [x, y]
  }
}
export const flies = (def: UnitDef) => def.armor === 'air'
