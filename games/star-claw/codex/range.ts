// The proving ground: a handful of bodies and one building that tell the drawing code of the battle what to show, in the very
// form a battle keeps them in. Nobody decides anything here; the stage says who walks, who fires and at whom.
import { UNITS, unitIndex } from '../../../src/web/minigames/star-claw/content'
import { FLY, gunNumber, SHOT_FIELDS, STEP, type ShotLog } from '../../../src/web/minigames/star-claw/crowd'
import type { Battle, Fx, Struct } from '../../../src/web/minigames/star-claw/engine'
import { raceById } from '../../../src/web/minigames/star-claw/content'
import { H, W } from '../../../src/web/minigames/star-claw/maps'
import { siteById } from '../../../src/web/minigames/star-claw/sites'
import type { Gun, Owner, RaceId, Side, SiteKind, UnitDef } from '../../../src/web/minigames/star-claw/types'
import { reaches } from './paper'

/** The middle of the field, where everything is set up. */
export const HOME = [W / 2, H / 2] as const
const ROOM = 160
const numbers = () => new Float32Array(ROOM), bytes = () => new Uint8Array(ROOM)
const log = (size: number): ShotLog => ({ count: 0, size, data: new Float32Array(size * SHOT_FIELDS) })
interface Hit { at: number; foe: number; x: number; y: number; gun: Gun; side: number }
/** What a place needs to have to be drawn. */
export interface Post { index: number; def: { id: SiteKind }; x: number; y: number; level: number; owner: Owner; aimX: number; aimY: number }

export class Range {
  time = 1
  readonly drawing = true
  readonly sides = ([0, 1] as const).map(() => ({ race: raceById.get('human')!, core: { x: HOME[0], y: HOME[1], level: 1 }, frenzyUntil: 0, pulseUntil: 0 }))
  structs: Struct[] = []
  pools: { x: number; y: number; r: number; side: number; until: number }[] = []
  readonly contest: { sites: Post[] } = { sites: [] }
  /** Troops leave their camp towards the front of the stage. */
  readonly field = { ahead: [[0, 1], [0, 1]] as const }
  readonly crowd = { top: 0, x: numbers(), y: numbers(), px: numbers(), py: numbers(), type: bytes(), side: bytes(), rank: bytes(), veiled: bytes(), alive: bytes(), gen: new Uint16Array(ROOM), heading: numbers(), fired: numbers().fill(-99), aiming: bytes(), hurtAt: numbers().fill(-99), slow: numbers(), log: log(1024), heavy: log(512) }
  /** Metres a second everybody moves at right now, and what they still can take. */
  readonly pace = numbers(); readonly hp = numbers(); private readonly ready = Array.from({ length: ROOM }, () => [0, 0])
  private hits: Hit[] = []
  private readonly later: { at: number; run: () => void }[] = []
  /** Somebody has fallen. */
  onFall: (event: Fx) => void = () => {}

  /** For the parts that draw battles. They only read what is here. */
  get battle() { return this as unknown as Battle }
  /** Sends everybody home. The clock jumps on, so shots that are still in the air are over. */
  clear(own: RaceId, side: Side, foe?: RaceId) {
    const { crowd, sides, contest } = this
    for (let i = 0; i < crowd.top; i++) crowd.alive[i] = 0
    crowd.top = 0; this.structs = []; this.pools = []; this.hits = []; this.later.length = 0; contest.sites = []; this.time += 8
    // Two different races, or the shots would take on the colours of a race that fights itself.
    sides[side].race = raceById.get(own)!; sides[1 - side].race = raceById.get(foe ?? (own === 'human' ? 'dark' : 'human'))!
    for (const army of sides) { army.frenzyUntil = army.pulseUntil = 0; army.core.x = HOME[0]; army.core.y = HOME[1] }
  }
  spawn(id: string, side: Owner, x: number, y: number, heading: number, rank = 0): number {
    const { crowd } = this
    let i = 0
    while (i < crowd.top && crowd.alive[i]) i++
    if (i >= ROOM) return -1
    crowd.top = Math.max(crowd.top, i + 1)
    const type = unitIndex.get(id)!
    crowd.alive[i] = 1; crowd.gen[i]++; crowd.type[i] = type; crowd.side[i] = side; crowd.rank[i] = rank; crowd.x[i] = crowd.px[i] = x; crowd.y[i] = crowd.py[i] = y; crowd.heading[i] = heading
    crowd.fired[i] = crowd.hurtAt[i] = -99; crowd.slow[i] = 0; crowd.veiled[i] = 0; this.pace[i] = 0; this.hp[i] = UNITS[type].hp; this.ready[i][0] = this.time + .35; this.ready[i][1] = this.time + .8
    return i
  }
  remove(i: number) { this.crowd.alive[i] = 0 }
  after(seconds: number, run: () => void) { this.later.push({ at: this.time + seconds, run }) }
  structById(id: number) { return this.structs.find(s => s.id === id) }
  /** One step of a fifteenth of a second. */
  step() {
    const { crowd, pace } = this
    this.time += STEP
    for (let i = 0; i < crowd.top; i++) { crowd.px[i] = crowd.x[i]; crowd.py[i] = crowd.y[i]; if (pace[i]) { crowd.x[i] += Math.cos(crowd.heading[i]) * pace[i] * STEP; crowd.y[i] += Math.sin(crowd.heading[i]) * pace[i] * STEP } }
    for (let k = this.later.length - 1; k >= 0; k--) if (this.later[k]?.at <= this.time) this.later.splice(k, 1)[0].run()
    if (this.pools.length) this.pools = this.pools.filter(p => p.until > this.time)
    const due = this.hits.filter(hit => hit.at <= this.time)
    if (!due.length) return
    this.hits = this.hits.filter(hit => hit.at > this.time)
    for (const { foe, x, y, gun, side } of due) {
      if (foe >= 0 && crowd.alive[foe]) { crowd.hurtAt[foe] = this.time; if (gun.slow) crowd.slow[foe] = this.time + gun.slow[1] }
      if (gun.splash) for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] !== side && Math.hypot(crowd.x[i] - x, crowd.y[i] - y) < gun.splash) crowd.hurtAt[i] = this.time
      if (gun.pool) this.pools.push({ x, y, r: gun.pool[0], side, until: this.time + gun.pool[1] })
    }
  }
  /** Harm to everybody of the other side around a spot; whoever has had enough falls. */
  blast(x: number, y: number, r: number, damage: number, side: Owner) {
    const { crowd } = this
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] !== side && Math.hypot(crowd.x[i] - x, crowd.y[i] - y) < r) {
      crowd.hurtAt[i] = this.time
      if ((this.hp[i] -= damage) > 0) continue
      crowd.alive[i] = 0; this.onFall({ k: 'die', x: crowd.x[i], y: crowd.y[i], side: crowd.side[i], a: crowd.type[i], b: crowd.heading[i], id: '', n: crowd.rank[i] })
    }
  }

  // ---- shots, written down the way the crowd of a battle does it ---------------------------------------
  private record(gun: Gun, side: number, type: number, rank: number, from: readonly [number, number, number], foe: number, tx: number, ty: number, spread: number) {
    const { crowd } = this, page = type === -1 ? crowd.heavy : crowd.log, k = (page.count++ % page.size) * SHOT_FIELDS, [x, y, high] = from, def = UNITS[crowd.type[foe]], air = def.armor === 'air'
    const far = Math.hypot(tx - x, ty - y), flight = gun.speed ? Math.max(.08, far / gun.speed) : 0, on = gun.pierce && far > .1 ? gun.pierce / far : 0, th = air ? FLY : Math.min(1.6, .35 + def.r), delay = Math.random() * spread
    page.data.set([x, y, high, tx + (tx - x) * on, ty + (ty - y) * on, th + (on && (th - high) * on * .3), this.time + delay, flight, gunNumber(gun), side, type, rank * 2], k)
    this.hits.push({ at: this.time + delay + flight, foe: gun.blind ? -1 : foe, x: tx, y: ty, gun, side })
  }
  /** Fires a gun at the first of these, with everything it does at once. */
  fire(gun: Gun, side: number, type: number, rank: number, from: readonly [number, number, number], foes: readonly number[]) {
    const { crowd } = this, open = foes.filter(i => crowd.alive[i] && reaches(gun, UNITS[crowd.type[i]].armor)), at = (i: number) => [crowd.x[i], crowd.y[i]] as const
    if (!open.length) return false
    if (gun.volley) { for (let k = 0; k < gun.volley; k++) { const foe = open[k % open.length]; this.record(gun, side, type, rank, from, foe, ...at(foe), .3) } return true }
    this.record(gun, side, type, rank, from, open[0], ...at(open[0]), STEP)
    for (let k = 1, last = open[0]; k <= (gun.chain ?? 0) && k < open.length; k++) { const next = open[k]; this.record(gun, side, -2, rank, [...at(last), UNITS[crowd.type[last]].armor === 'air' ? FLY : 1], next, ...at(next), STEP); last = next }
    return true
  }
  /** Lets somebody use whatever is loaded. `haste` is how much faster than usual. */
  shoot(i: number, foes: readonly number[], haste = 1) {
    const { crowd, time } = this, def: UnitDef = UNITS[crowd.type[i]], air = def.armor === 'air'
    if (!crowd.alive[i]) return
    crowd.aiming[i] = 1
    def.guns.forEach((gun, k) => {
      if (time < this.ready[i][k]) return
      const high = air ? FLY : k ? .8 + def.r * 1.4 : .4 + def.r * 1.15
      if (this.fire(gun, crowd.side[i], crowd.type[i], crowd.rank[i], [crowd.x[i], crowd.y[i], high], foes)) { this.ready[i][k] = time + gun.every / haste * (.95 + Math.random() * .1); crowd.fired[i] = time }
    })
  }
  post(id: SiteKind, level: number, owner: Owner): Post {
    const site: Post = { index: 0, def: siteById.get(id)!, x: HOME[0], y: HOME[1], level, owner, aimX: HOME[0], aimY: HOME[1] }
    this.contest.sites = [site]
    return site
  }
}
