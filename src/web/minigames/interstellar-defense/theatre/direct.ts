// Who stands where and what he is doing, from moment to moment. A scene only says who comes, goes, sits down or lights a lamp; how he
// gets there, whom he looks at and what his hands do is decided here. Nothing in here knows about pictures.
import type { Actor, Scene, Voice } from '../story/types'
import { clamp, doing, drift, hash, mix, MOODS, smooth, TAU, type Doing } from './body'
import { CAST, crew, unit, type Figure } from './cast'
import type { Round, Site } from './places'
import { propOf } from './props'
import { speaking, type Beat } from './script'

const { abs, atan2, cos, hypot, max, min, PI, sin, sqrt } = Math
type Spot = readonly [x: number, y: number]
type Act = NonNullable<Scene['shots'][number]['acts']>[number]
const rad = (degrees: number) => degrees * PI / 180
/** The shortest way round from one direction to another. */
export const round = (a: number) => a - TAU * Math.round(a / TAU)
/** Comes closer to something, the faster the further it is away, and never beyond it. */
export const near = (v: number, goal: number, rate: number, dt: number) => goal + (v - goal) * Math.exp(-rate * dt)
const step = (v: number, goal: number, most: number) => v < goal ? min(goal, v + most) : max(goal, v - most)

/** What an actor of a scene looks like. */
export function figureOf({ figure, race }: Pick<Actor, 'figure' | 'race'>, seed: number): Figure | null {
  return propOf(figure, race, seed) ?? (figure === 'crew' ? race ? crew(seed, race) : CAST.crew!() : figure === 'tape' ? propOf('recorder') : CAST[figure as Voice]?.() ?? unit(figure))
}

/** What is carried upright on the palm of a hand; everything else hangs from it. */
const LEVEL = new Set<string>(['cup', 'candle', 'bowl', 'plate', 'bread', 'paper', 'iou', 'ledger', 'manual', 'logbook', 'tape', 'flower', 'stone', 'quartz', 'egg', 'seal', 'wrench'])
/** Somebody who only snores need not be woken for it. */
const SNORE = /^[\s呼噜…。，！~—]*$/

/** One thing after the other. `wait` are seconds before it begins. */
interface Task { does: Act['does'] | 'take' | 'give'; to?: Spot; turn?: number; wait: number; t: number; seconds: number; path?: Spot[]; pace?: number; long?: number; gone?: number; what?: Role; from?: number; roll?: number }

/** Somebody or something on the stage. */
export class Role {
  readonly d: Doing; readonly size: number; readonly alive: boolean; readonly flies: boolean; readonly foot: number
  x: number; y: number; high = 0; turn: number; here: boolean
  /** How brightly it burns, and how brightly it is meant to. */
  lit: number; goal: number
  /** Still in the light he comes out of; the size of something that is being put down; how far it lies in somebody's hand. */
  pale = 0; grow = 1; grip = 0; hand: Role | null = null
  /** On its way to the ground; how far the eyes are shut. */
  falls = false; shut = 0
  /** What he sits on, what he works on, and what he wants to look at. */
  seat: Role | null = null; job: Role | null = null; aim: { x: number; y: number; high: number } | null = null
  busy = false; queue: Task[] = []; swing = 0; home: number; moved = 0; heard = 0; ground = 0
  /** His eyes are shut and he looks at nobody, until there is something else for him to do or to say. */
  asleep = false
  /** Has nothing to work on and reads a letter instead. */
  reads = false
  readonly mood: number[] = MOODS.map((_, k) => k ? 0 : 1)
  /** `more` is how much larger than usual the place shows it. */
  constructor(readonly id: string, readonly actor: Actor, readonly figure: Figure, readonly seed: number, more = 1) {
    const { at: [x, y], turn = 270, size = 1, off, dark } = actor
    this.x = x; this.y = y; this.turn = this.foot = this.home = rad(turn); this.size = size * more; this.here = !off; this.alive = !!figure.alive; this.flies = actor.figure === 'ship' || actor.figure === 'shuttle'
    this.lit = this.goal = dark ? 0 : 1; this.d = doing(seed); this.d.lit = this.lit
  }
  get burns() { return !!this.figure.glow || this.actor.figure === 'gate' }
  /** Whether it stands in the way of others. */
  get solid() { const { alive, small, wall, hung } = this.figure; return this.here && !alive && !small && wall === undefined && hung === undefined && !this.flies && this.actor.figure !== 'gate' }
  /** How high the eyes are, or the middle of something without eyes. */
  get eyes() { const { figure: { eyes }, d, size, high } = this; return high + eyes * size - (this.seat && !this.figure.perch ? .33 * d.sit : 0) }
  get goes() { return this.queue[0]?.does === 'walk' || this.queue[0]?.does === 'leave' }
}

/** How far a spot is inside something that stands about: above 0 it is in the way. `more` is the room somebody needs around himself. */
function inside(role: Role, x: number, y: number, more: number): number {
  const { figure: { top, r, seat }, size } = role, dx = x - role.x, dy = y - role.y
  if (!top || seat) return r * size + more - hypot(dx, dy)
  const c = cos(role.turn), s = sin(role.turn), u = abs(dx * c + dy * s), v = abs(dy * c - dx * s)
  return min(top[1] * size + more - u, top[2] * size + more - v)
}

/** A net of spots a quarter of a metre apart, to find a way around things. */
const CELL = .25, WIDE = 28, DEEP = 19, NX = WIDE / CELL + 1, NY = DEEP / CELL + 1
export function wayTo(from: Spot, to: Spot, blocked: (x: number, y: number) => boolean): Spot[] {
  const clear = (a: Spot, b: Spot) => { const d = hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / .12); for (let k = 1; k < n; k++) if (blocked(mix(a[0], b[0], k / n), mix(a[1], b[1], k / n))) return false; return true }
  if (clear(from, to)) return [from, to]
  const cell = ([x, y]: Spot) => clamp(Math.round((x + WIDE / 2) / CELL), 0, NX - 1) + NX * clamp(Math.round((y + DEEP / 2) / CELL), 0, NY - 1), spot = (c: number): Spot => [c % NX * CELL - WIDE / 2, Math.floor(c / NX) * CELL - DEEP / 2]
  const start = cell(from), goal = cell(to), cost = new Float32Array(NX * NY).fill(Infinity), back = new Int32Array(NX * NY).fill(-1), open: [number, number][] = [[0, start]], [gx, gy] = spot(goal)
  cost[start] = 0
  while (open.length) {
    let best = 0
    for (let k = 1; k < open.length; k++) if (open[k][0] < open[best][0]) best = k
    const [, c] = open[best]; open[best] = open[open.length - 1]; open.pop()
    if (c === goal) break
    const i = c % NX, j = Math.floor(c / NX)
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) {
      if (!u && !v || i + u < 0 || j + v < 0 || i + u >= NX || j + v >= NY) continue
      const q = c + u + v * NX, [x, y] = spot(q), sum = cost[c] + (u && v ? 1.414 : 1)
      if (sum >= cost[q] || q !== goal && blocked(x, y)) continue
      cost[q] = sum; back[q] = c; open.push([sum + hypot(x - gx, y - gy) / CELL, q])
    }
  }
  if (back[goal] < 0) return [from, to]
  const path: Spot[] = [to]
  for (let c = back[goal]; c >= 0 && c !== start; c = back[c]) path.push(spot(c))
  path.push(from); path.reverse()
  // Nobody walks along the lines of a net: corners that need not be there are cut.
  const out: Spot[] = [from]
  for (let k = 0; k < path.length - 1;) { let q = path.length - 1; while (q > k + 1 && !clear(path[k], path[q])) q--; out.push(path[q]); k = q }
  return out
}

export class Direction {
  readonly roles: readonly Role[]; readonly by = new Map<string, Role>()
  /** The gate far away outside a window; how far the ground trembles; what everybody would look at just now. */
  gate: number; gateGoal: number; quake = 0
  /** For whoever wants little motion: nothing tumbles across the picture. */
  still = false
  private event: { x: number; y: number; high: number; till: number } | null = null
  private now = 0; private shot = -1; private last: Role | null = null; private eye: Spot = [0, -8]; private seconds = 3; private cut = true
  constructor(readonly scene: Scene, readonly site: Site) {
    const roles: Role[] = []
    scene.actors.forEach((actor, k) => { const figure = figureOf(actor, k + 1); if (figure) { const role = new Role(actor.id, actor, figure, k + 1, actor.figure === 'clock' ? site.clock?.size : 1); roles.push(role); this.by.set(actor.id, role) } })
    for (const r of roles) { const by = r.actor.held ? this.by.get(r.actor.held) : null; if (by) { r.hand = by; r.grip = 1; r.x = by.x; r.y = by.y; r.here &&= by.here } }
    this.roles = roles; this.gate = this.gateGoal = site.gate?.lit ? 1 : 0
    this.rest()
  }
  /** Whoever speaks with this voice: the one who is there, if there are several. */
  voice(who: Voice | undefined): Role | null {
    if (!who || who === 'narrator') return null
    const all = this.roles.filter(({ actor: { id, figure } }) => figure === who || id === who || who === 'tape' && figure === 'recorder')
    return all.find(r => r.here) ?? all[0] ?? null
  }

  // ---- what lies on what ---------------------------------------------------------------------------------
  /** Puts small things onto the furniture they stand on, and tells everything how high the ground is below it. */
  private rest() {
    const { site } = this, tops = this.roles.filter(r => r.figure.top && r.actor.figure !== 'plate' && r.actor.figure !== 'bowl')
    for (const r of this.roles) { r.ground = site.ground(r.x, r.y); if (!r.figure.small && !r.hand) r.high = this.level(r) }
    for (const r of this.roles) if (r.figure.small && !r.hand && !r.falls) this.lay(r, tops)
  }
  private lay(r: Role, tops: readonly Role[] = this.roles.filter(q => q.figure.top && q.actor.figure !== 'plate' && q.actor.figure !== 'bowl')) {
    const under = tops.filter(t => t !== r && (t.here || !r.here) && inside(t, r.x, r.y, .1) > 0 && t.actor.figure !== r.actor.figure).sort((a, b) => b.figure.top![0] * b.size - a.figure.top![0] * a.size)[0]
    if (!under) { r.high = r.ground = this.site.ground(r.x, r.y); return }
    // Nothing sticks out over the edge.
    const [high, long, wide] = under.figure.top!, c = cos(under.turn), s = sin(under.turn), dx = r.x - under.x, dy = r.y - under.y, room = min(.1, r.figure.r * r.size * .7), a = max(0, long * under.size - room), b = max(0, wide * under.size - room), u = clamp(dx * c + dy * s, -a, a), v = clamp(dy * c - dx * s, -b, b)
    r.x = under.x + u * c - v * s; r.y = under.y + u * s + v * c; r.high = under.high + high * under.size + (under.actor.figure === 'table' ? this.site.lift ?? 0 : 0)
  }
  private level(r: Role) {
    if (r.flies) return r.high || (r.actor.figure === 'shuttle' && this.site.room ? 0 : r.actor.figure === 'shuttle' ? .7 : -.35)
    if (r.actor.figure === 'clock' && this.site.clock) return this.site.clock.high - 1.9 * r.size
    if (r.figure.perch && r.seat) return r.seat.high + (r.seat.figure.seat ?? .4) * r.seat.size * smooth(r.d.sit)
    return this.site.ground(r.x, r.y)
  }

  // ---- a new picture ---------------------------------------------------------------------------------------
  begin(k: number, seconds: number) {
    const shot = this.scene.shots[k], cut = !!shot.cut || !k, a = rad(shot.from), acts = shot.acts ?? []
    this.shot = k; this.seconds = seconds; this.cut = cut; this.eye = [shot.at[0] + cos(a) * shot.far, shot.at[1] + sin(a) * shot.far]
    if (cut) this.settle()
    // Work at a lamp ends with the picture, at a table it goes on until somebody has something else to do.
    for (const r of this.roles) if (r.busy && (r.job?.actor.figure === 'lampstand' || cut && acts.some(q => q.who === r.id && (q.does === 'enter' || q.does === 'walk' || q.does === 'leave')))) this.idle(r)
    acts.forEach((act, n) => this.order(act, acts, n, cut))
    if (cut) this.arrange()
    this.rest()
    if (cut) { this.last = null; this.tick(0, null, true) }
  }
  private idle(r: Role) { r.busy = r.reads = false; r.job = null }
  private order({ who, does, to, turn }: Act, acts: readonly Act[], n: number, cut: boolean) {
    const role = this.by.get(who)
    if (!role) return
    if (does !== 'sleep') role.asleep = false
    const queue = role.queue, first = !queue.length, facing = turn === undefined ? undefined : rad(turn), add = (task: Partial<Task> & { does: Task['does'] }) => { const all: Task = { wait: 0, t: 0, seconds: 0, ...task }; queue.push(all); return all }, stagger = cut ? 0 : .12 + .3 * hash(role.seed + this.shot)
    if (does === 'enter') {
      const was = role.here
      role.here = true
      for (const q of this.roles) if (q.hand === role && !q.actor.off) q.here = true
      // Something that somebody has held is put down.
      if (role.hand && to) {
        const by = role.hand; role.hand = null; role.x = to[0]; role.y = to[1]; this.lay(role); if (facing !== undefined) role.turn = facing
        if (cut) { role.grip = 0; return }
        role.hand = by; this.later.push(() => by.queue.push({ does: 'give', wait: 0, t: 0, seconds: 1, what: role })); return
      }
      if (cut) { this.stand(role); if (to) { role.x = to[0]; role.y = to[1] } else if (!was) { role.x = role.actor.at[0]; role.y = role.actor.at[1] } if (facing !== undefined) role.turn = facing; role.home = role.turn; return }
      if (was) { if (to) add({ does: 'walk', to, turn: facing, wait: stagger }); return }
      if (role.flies) { add({ does: 'enter', to: to ?? role.actor.at, seconds: max(2.6, this.seconds * 1.5) }); role.turn = facing ?? role.turn; return }
      if (!role.alive) { this.bring(role, acts); return }
      // Whoever comes on foot does not appear out of nothing: he comes through a door, out of the light of the gate, or from beside the picture.
      const [x, y] = role.actor.at, door = this.roles.find(r => r.actor.figure === 'door' && hypot(r.x - x, r.y - y) < 1.3), gate = this.by.get('gate'), more = acts.slice(n + 1).some(q => q.who === who && q.does === 'walk')
      role.x = x; role.y = y
      if (door) { const b = door.turn + PI; role.x = door.x + cos(b) * .75; role.y = door.y + sin(b) * .75; door.busy = true; if (!more || y < door.y) add({ does: 'walk', to: [x, y], wait: .55 }); else queue.push({ does: 'nod', wait: .5, t: 0, seconds: 0 }) }
      else if (gate && y > gate.y + .6 && abs(x - gate.x) < 2.6) { role.y = min(y, 6.5); role.pale = 1; role.x = gate.x + (x - gate.x) * .5 }
      else {
        const { at, far, from } = this.scene.shots[this.shot], a = rad(from), side = (x - at[0]) * -sin(a) + (y - at[1]) * cos(a), way = side < 0 ? -1 : 1, out = max(0, far * .66 + .5 - abs(side))
        role.x = x - sin(a) * way * min(3, out); role.y = y + cos(a) * way * min(3, out); if (!more) add({ does: 'walk', to: [x, y], turn: facing })
      }
      role.turn = atan2(y - role.y, x - role.x) || role.turn; if (to) add({ does: 'walk', to, turn: facing }); return
    }
    // With little motion an egg does not come rolling: as soon as the picture is there it is where it was going to.
    if (does === 'walk' && to && this.still && role.actor.figure === 'egg') { [role.x, role.y] = to; role.grow = 1; return }
    if (does === 'walk') { add({ does, to, turn: facing, wait: first ? stagger : 0 }); return }
    if (does === 'leave') {
      if (!role.here) return
      if (!role.alive && !to) { const taker = cut ? null : this.taker(role, acts); if (taker) { const t = taker.queue, at = t.findIndex(q => q.does === 'leave' || q.does === 'walk'), task: Task = { does: 'take', wait: 0, t: 0, seconds: .9, what: role }; if (at < 0) t.push(task); else t.splice(at, 0, task) } else role.here = false; return }
      if (!to && cut) { role.here = false; queue.length = 0; return }
      add({ does, to: to ?? this.exit(role), wait: first ? stagger : 0 }); return
    }
    if (does === 'sleep') { if (cut && first || !role.alive) role.asleep = true; else add({ does, wait: first ? stagger : .5 }); return }
    if (does === 'sit') { if (cut && first) { this.seat(role, facing); role.d.sit = 1 } else add({ does, turn: facing }); return }
    if (does === 'work') { if (cut && first && role.alive) { this.engage(role, facing); role.d.work = .9 } else add({ does, turn: facing }); return }
    if (does === 'light') { const lamps = acts.filter(q => q.does === 'light' && !this.by.get(q.who)?.alive); add({ does, to, wait: role.alive ? stagger : .25 + .45 * lamps.findIndex(q => q.who === who) }); return }
    if (does === 'dim') { const loud = acts.filter(q => q.does === 'dim').length > 1 || role.actor.figure === 'gate' || role.actor.figure === 'window'; add({ does, wait: .5 + (role.actor.figure === 'gate' ? .5 : .07 * hash(role.seed)), seconds: loud ? 1 : 0 }); return }
    add({ does, to, turn: facing, wait: does === 'turn' && !role.alive ? .3 : first ? stagger : 0, seconds: does === 'wave' ? 2.4 : does === 'nod' ? 1.7 : does === 'drop' ? .8 : 0 })
  }
  /** Things are brought by whoever goes there, or put down by whoever stands beside them. */
  private bring(thing: Role, acts: readonly Act[]) {
    const [x, y] = thing.actor.at; thing.x = x; thing.y = y
    const ends = (r: Role): Spot => { const go = [...acts].reverse().find(q => q.who === r.id && q.to && (q.does === 'walk' || q.does === 'enter')); return go?.to ?? [r.x, r.y] }, people = this.roles.filter(r => r.alive && (r.here || acts.some(q => q.who === r.id && q.does === 'enter')) && (r.figure.back || r.figure.eyes > .8 && r.figure.eyes < 2.3)).map(r => ({ r, d: hypot(ends(r)[0] - x, ends(r)[1] - y) })).sort((a, b) => a.d - b.d)[0]
    if (!thing.figure.small && thing.figure.hung === undefined || !people || people.d > 2.2) { thing.grow = 0; return }
    // The one who carries it may be told to walk only after this, so the task waits at the end of his queue.
    this.lay(thing); thing.hand = people.r; thing.grip = 1; thing.grow = acts.some(q => q.who === people.r.id && q.does === 'walk') ? 1 : 0
    this.later.push(() => { const { queue } = people.r, k = queue.findIndex(q => q.does === 'light'), task: Task = { does: 'give', wait: 0, t: 0, seconds: 1, what: thing }; if (k < 0) queue.push(task); else queue.splice(k, 0, task) })
  }
  private readonly later: (() => void)[] = []
  private taker(thing: Role, acts: readonly Act[]): Role | null { return this.roles.filter(r => r.alive && r.here && (r.figure.back || r.figure.eyes > .8 && r.figure.eyes < 2.3) && acts.some(q => q.who === r.id && (q.does === 'leave' || q.does === 'walk'))).sort((a, b) => hypot(a.x - thing.x, a.y - thing.y) - hypot(b.x - thing.x, b.y - thing.y))[0] ?? null }
  /** The nearest door, or simply out of the picture. */
  private exit(r: Role): Spot { const door = this.roles.find(q => q.actor.figure === 'door'); if (door) return [door.x, door.y + .7]; const { at } = this.scene.shots[this.shot]; return [r.x < at[0] ? -11 : 11, r.y - .5] }

  // ---- sitting, working, standing ----------------------------------------------------------------------------
  private stand(r: Role) { r.seat = null; r.d.sit = 0; r.d.walk = 0; r.queue.length = 0; this.idle(r) }
  /** Where the feet are when he sits on this. */
  private before(seat: Role, turn: number): Spot { return [seat.x + cos(turn) * .4, seat.y + sin(turn) * .4] }
  private chairFor([x, y]: Spot, r: Role) { return this.roles.filter(q => q.here && q.figure.seat && !this.roles.some(o => o !== r && o.seat === q) && hypot(q.x - x, q.y - y) < 1.5).sort((a, b) => hypot(a.x - x, a.y - y) - hypot(b.x - x, b.y - y))[0] ?? null }
  private seat(r: Role, facing?: number, at: Spot = [r.x, r.y]) {
    const seat = this.chairFor(at, r), wish = facing ?? r.turn
    r.seat = seat; r.d.seat = seat ? seat.high - this.site.ground(r.x, r.y) + seat.figure.seat! * seat.size : 0
    if (!seat) return
    // A chair has a back, a stool does not mind.
    const turn = seat.actor.figure === 'chair' ? seat.turn + clamp(round(wish - seat.turn), -.3, .3) : wish, [x, y] = r.figure.perch ? [seat.x, seat.y] : this.before(seat, seat.actor.figure === 'chair' ? seat.turn : turn)
    r.x = x; r.y = y; r.turn = r.home = turn
  }
  private engage(r: Role, facing?: number) {
    const jobs = ['desk', 'console', 'table', 'lampstand', 'locker', 'stove', 'gate', 'recorder', 'cradle', 'crate', 'stool', 'kettle'], reach = (q: Role) => -inside(q, r.x, r.y, 0)
    const job = this.roles.filter(q => q.here && q !== r && q !== r.seat && jobs.includes(q.actor.figure) && reach(q) < (q.actor.figure === 'gate' ? 2.2 : q.actor.figure === 'lampstand' ? 1.1 : r.seat ? .8 : .5)).sort((a, b) => reach(a) + jobs.indexOf(a.actor.figure) * .08 - reach(b) - jobs.indexOf(b.actor.figure) * .08)[0] ?? null
    r.busy = true; r.job = job; r.reads = !job && !!r.figure.reads && !this.roles.some(q => q.hand === r); r.d.high = job ? clamp(job.figure.top ? job.high + job.figure.top[0] * job.size - r.ground : job.actor.figure === 'lampstand' ? 1.25 : 1, .3, 1.35) : 1.02
    if (facing !== undefined) r.turn = facing
    else if (job && !r.seat) { const a = atan2(job.y - r.y, job.x - r.x); if (abs(round(a - r.turn)) > .5) r.home = a }
  }
  /** Everybody has arrived, everything that was about to happen has happened. */
  private settle() {
    for (const r of this.roles) {
      for (const q of r.queue) {
        if ((q.does === 'walk' || q.does === 'enter') && q.to) { r.x = q.to[0]; r.y = q.to[1] } if (q.turn !== undefined) this.face(r, q.turn)
        if (q.does === 'leave') { r.here = false; if (q.to) { r.x = q.to[0]; r.y = q.to[1] } } if (q.does === 'sit') { this.seat(r, q.turn); r.d.sit = 1 } if (q.does === 'work') this.engage(r, q.turn); if (q.does === 'sleep') r.asleep = true
        if (q.does === 'light') { const lamp = this.lamp(r, q.to); if (lamp) lamp.goal = 1 } if (q.does === 'dim') this.dim(r)
        if (q.what) { q.what.hand = null; q.what.grip = 0; q.what.grow = 1; if (q.does === 'take') q.what.here = false }
      }
      r.queue.length = 0; r.lit = r.goal; r.pale = 0; r.d.walk = 0; r.d.wave = r.d.nod = r.d.reach = r.d.start = 0; r.grow = 1; r.falls = false; if (r.actor.figure === 'door') r.busy = false
      // Only what is itself on the stage can have been carried away. What waits in the hand of somebody who has not come yet stays there.
      if (r.here && r.hand && !r.hand.here) { r.here = false; r.hand = null; r.grip = 0 }
    }
    this.gate = this.gateGoal; this.event = null; this.quake = 0
  }
  private face(r: Role, turn: number) { if (r.figure.swivel !== undefined) { r.swing = turn - r.foot; r.turn = r.foot } else { r.turn = turn; r.home = turn } }
  /** Nobody stands in a table, and no two people stand in each other. */
  private arrange() {
    const people = this.roles.filter(r => r.alive && r.here && !r.seat && r.figure.eyes < 3)
    for (let k = 0; k < 6; k++) for (const r of people) {
      for (const q of this.roles) {
        if (q === r || !q.here) continue
        if (q.solid) { const deep = inside(q, r.x, r.y, .2 * min(1, r.figure.r / .3)); if (deep > 0) { const d = hypot(r.x - q.x, r.y - q.y) || 1; r.x += (r.x - q.x) / d * deep * .6; r.y += (r.y - q.y) / d * deep * .6 } }
        else if (q.alive && q.figure.eyes < 3) { const d = hypot(r.x - q.x, r.y - q.y) || .01, deep = (r.figure.r * r.size + q.figure.r * q.size) * .92 - d; if (deep > 0) { const own = q.seat ? 1 : .5; r.x += (r.x - q.x) / d * deep * own; r.y += (r.y - q.y) / d * deep * own } }
      }
    }
  }
  /** What can be lit and stands nearest to a spot. One that is dark comes first. */
  lamp(r: Role, to?: Spot): Role | null {
    if (!r.alive && r.burns) return r
    const [x, y] = to ?? [r.x, r.y], all = this.roles.filter(q => q !== r && q.here && !q.alive && q.burns && !['egg', 'eggs', 'quartz', 'stove', 'cradle'].includes(q.actor.figure)).map(q => ({ q, d: hypot(q.x - x, q.y - y) + (q.goal < .5 ? 0 : 1.2) })).sort((a, b) => a.d - b.d)[0]
    return all && all.d < 4.5 ? all.q : null
  }
  private dim(r: Role) { if (r.actor.figure === 'window') this.gateGoal = 0; r.goal = 0 }

  // ---- walking ------------------------------------------------------------------------------------------------
  private path(r: Role, to: Spot): Spot[] {
    if (r.flies || r.figure.r > 1 || !r.alive) return [[r.x, r.y], to]
    const things = this.roles.filter(q => q.solid && q !== r.seat), people = this.roles.filter(q => q.alive && q.here && q !== r && !q.goes && q.figure.eyes < 3), rounds: readonly Round[] = this.site.solid, from: Spot = [r.x, r.y], body = min(.26, r.figure.r * r.size)
    return wayTo(from, to, (x, y) => {
      const close = min(hypot(x - from[0], y - from[1]), hypot(x - to[0], y - to[1])), more = close < .55 ? .02 : body
      return things.some(q => inside(q, x, y, more) > 0) || rounds.some(q => hypot(x - q.x, y - q.y) < q.r + more * .6) || people.some(q => hypot(x - q.x, y - q.y) < q.figure.r * q.size + more * .8)
    })
  }
  private go(r: Role, q: Task, dt: number): boolean {
    if (!q.path) {
      // Whoever is about to sit down goes to where his feet will be.
      let to = q.to!; const next = r.queue[1]
      if (next?.does === 'sit') { const seat = this.chairFor(to, r); if (seat) { const turn = seat.actor.figure === 'chair' ? seat.turn : next.turn ?? q.turn ?? atan2(seat.y - r.y, seat.x - r.x) + PI; to = r.figure.perch ? [seat.x + cos(turn) * .3, seat.y + sin(turn) * .3] : this.before(seat, turn) } }
      const path = this.path(r, to), long = path.reduce((sum, p, k) => k ? sum + hypot(p[0] - path[k - 1][0], p[1] - path[k - 1][1]) : 0, 0), own = (r.figure.speed ?? .9) * sqrt(r.size), left = max(.8, this.seconds - (r.queue.length > 1 ? 1.5 : .5) - q.wait)
      q.path = path; q.long = long; q.gone = 0; q.pace = clamp(long / left, own * .8, own * 1.7)
      // After a cut he is under way already, if the way is too long for the picture.
      if (this.cut && long > own * 1.25 * left) { q.pace = own * 1.25; q.gone = long - q.pace * left; r.d.walk = 1 }
      if (r.actor.figure === 'egg') q.roll = Math.round(long / (TAU * .135 * r.size)) / long
      if (r.seat) { r.seat = null }
      this.idle(r)
    }
    const { path, long = 0, pace = 1 } = q, end = long - (q.gone ?? 0), speed = r.d.walk * pace * clamp(end / .28 + .12), before = r.d.sit > .15
    // First on his feet, then in the right direction, then off.
    if (before) { r.d.sit = step(r.d.sit, 0, dt / .7); return false }
    r.d.sit = 0
    const at = this.along(path, (q.gone ?? 0) + .06), way = atan2(at[1] - r.y, at[0] - r.x), off = abs(round(way - r.turn)), sideways = r.flies || !r.alive
    if (end > .1 && !sideways) r.turn += clamp(round(way - r.turn), -dt * 5.5, dt * 5.5)
    r.d.walk = step(r.d.walk, end > .02 && (off < .7 || sideways) ? 1 : end > .02 ? .25 : 0, dt / .22)
    const gone = speed * dt; q.gone = min(long, (q.gone ?? 0) + gone); [r.x, r.y] = this.along(path, q.gone)
    r.d.gait += gone * (q.roll ?? 1 / ((r.figure.stride ?? 1.2) * r.size)); r.pale = min(r.pale, clamp(1 - (q.gone - .1) / 1.1)); r.moved = gone
    if (end - gone > .012) return false
    r.d.walk = step(r.d.walk, 0, dt / .15)
    if (q.turn !== undefined && !this.swivel(r, q.turn, dt)) return false
    if (q.turn === undefined) r.home = r.turn
    return r.d.walk <= .01
  }
  private along(path: readonly Spot[], gone: number): Spot {
    let left = gone
    for (let k = 1; k < path.length; k++) { const [a, b] = [path[k - 1], path[k]], d = hypot(b[0] - a[0], b[1] - a[1]); if (left <= d || k === path.length - 1) { const t = d ? min(1, left / d) : 1; return [mix(a[0], b[0], t), mix(a[1], b[1], t)] } left -= d }
    return path[path.length - 1]
  }
  /** Where somebody who is on his way will be in `t` seconds. */
  soon(r: Role, t: number): Spot {
    const q = r.queue[0]
    return q?.does !== 'walk' || !q.to ? [r.x, r.y] : q.path?.length ? this.along(q.path, min(q.long ?? 0, (q.gone ?? 0) + (q.pace ?? 1) * t)) : t > q.wait + .8 ? q.to : [r.x, r.y]
  }
  /** Turns somebody, or the head of a lamp. True when he looks where he should. */
  private swivel(r: Role, turn: number, dt: number): boolean {
    if (r.figure.swivel !== undefined) { const goal = turn - r.foot, way = goal > PI ? goal - TAU : goal < -PI ? goal + TAU : goal, whole = r.x > 0 && way < -PI + .01 ? way + TAU : r.x < 0 && way > PI - .01 ? way - TAU : way; const d = whole - r.swing; r.swing += clamp(d, -dt * 1.9, dt * 1.9); return abs(whole - r.swing) < .01 }
    const d = round(turn - r.turn), fast = r.figure.r > 3 ? .42 : r.alive ? 3.4 : 2.2
    r.turn += clamp(d, -dt * fast, dt * fast); r.home = turn
    if (r.figure.r > 3) this.quake = max(this.quake, min(1, abs(d) * 2))
    else if (r.alive && abs(d) > .5 && !r.seat && r.figure.r < 1) { r.d.walk = max(r.d.walk, .28); r.d.gait += dt * .9 }
    return abs(d) < .02
  }

  // ---- every moment -------------------------------------------------------------------------------------------
  /** `beat` is what is being said. `snap` puts everything where it belongs at once. */
  tick(dt: number, beat: Beat | null, snap = false) {
    this.now += dt; this.quake = near(this.quake, 0, 3, dt)
    for (const work of this.later.splice(0)) work()
    for (const r of this.roles) { r.moved = 0; if (!r.goes) r.d.walk = step(r.d.walk, 0, dt / .2); this.act(r, dt) }
    this.gate = step(this.gate, this.gateGoal, dt / (this.gateGoal > this.gate ? 3 : .8))
    const words = beat?.words ?? null, speaker = this.voice(words?.who)
    for (const r of this.roles) this.live(r, dt, words, speaker, snap)
    if (words && speaker) this.last = speaker
    this.rest()
  }
  private act(r: Role, dt: number) {
    const { d } = r, q = r.queue[0]
    if (r.grow < 1 && !r.hand) r.grow = min(1, r.grow + dt / .3)
    if (!r.here || !q) return
    if (q.wait > 0) { q.wait -= dt; return }
    q.t += dt
    const done = () => { r.queue.shift() }
    if (q.does === 'walk') { if (this.go(r, q, dt)) done() }
    else if (q.does === 'leave') { if (this.go(r, q, dt)) { r.here = false; done() } }
    else if (q.does === 'enter') {
      // A ship comes in from far behind, high up, and settles.
      const t = clamp(q.t / q.seconds), u = 1 - (1 - t) ** 3, c = cos(r.turn), s = sin(r.turn), far = (1 - u) * 26, low = this.site.room ? 0 : r.actor.figure === 'shuttle' ? .7 : -.35
      r.x = q.to![0] - c * far * .8; r.y = q.to![1] - s * far * .8 + (1 - u) * 10; r.high = low + (1 - u) * 7; d.walk = 1 - .6 * u; if (t >= 1) { r.high = low; done() }
    }
    else if (q.does === 'turn') { if (this.swivel(r, q.turn ?? r.turn, dt)) done() }
    else if (q.does === 'sit') { if (!r.seat) this.seat(r, q.turn); d.sit = step(d.sit, 1, dt / .85); if (d.sit >= 1) done() }
    else if (q.does === 'work') { this.engage(r, q.turn); done() }
    else if (q.does === 'sleep') { r.asleep = true; done() }
    else if (q.does === 'wave') { d.wave = smooth(q.t / .35) * smooth((q.seconds - q.t) / .4); d.waved += dt; if (q.t >= q.seconds) done() }
    else if (q.does === 'nod') { d.nod = smooth(q.t / .2) * smooth((q.seconds - q.t) / .4); d.nodded += dt; if (q.t >= q.seconds) done() }
    else if (q.does === 'light') this.kindle(r, q, dt, done)
    else if (q.does === 'dim') {
      this.dim(r); done()
      if (q.seconds) { this.event = { x: r.x, y: r.y, high: 1.6, till: this.now + 2.5 }; for (const p of this.roles) if (p.alive && p.here && !p.asleep && p.figure.eyes < 3) p.d.start = max(p.d.start, .9) }
    }
    else if (q.does === 'give' || q.does === 'take') {
      const thing = q.what!, give = q.does === 'give', dx = thing.x - r.x, dy = thing.y - r.y, far = hypot(dx, dy)
      if (!give && far > .95 && !q.path) { r.queue.unshift({ does: 'walk', to: [r.x + dx * (1 - .62 / far), r.y + dy * (1 - .62 / far)], wait: 0, t: 0, seconds: 0 }); return }
      r.turn += clamp(round(atan2(dy, dx) - r.turn), -dt * 5, dt * 5); d.high = clamp(thing.figure.hung ? 1.85 : thing.high - r.ground + .15, .25, 1.85); d.reach = smooth(q.t / (q.seconds * .45)) * smooth((q.seconds - q.t) / (q.seconds * .4))
      const u = clamp((q.t / q.seconds - .3) / .4)
      if (give) { thing.grow = min(1, thing.grow + dt / .25); thing.grip = 1 - u } else { thing.hand = r; thing.grip = u }
      if (q.t >= q.seconds) { d.reach = 0; if (give) { thing.hand = null; thing.grip = 0 } done() }
    }
    else if (q.does === 'drop') {
      const thing = q.what ??= r.alive ? this.roles.find(p => p.hand === r) ?? this.roles.filter(p => p.figure.small && p.here && !p.alive && hypot(p.x - r.x, p.y - r.y) < 1.4).sort((a, b) => hypot(a.x - r.x, a.y - r.y) - hypot(b.x - r.x, b.y - r.y))[0] : r
      if (q.t <= dt) {
        d.start = r.alive ? 1 : 0
        if (thing) { if (thing.hand) { thing.x = thing.hand.x + cos(thing.hand.turn) * .4; thing.y = thing.hand.y + sin(thing.hand.turn) * .4; thing.high = .95 } thing.hand = null; thing.grip = 0; thing.falls = true; q.from = max(thing.ground + .6, thing.high) }
      }
      // It falls, and jumps once more. Paper takes its time.
      if (thing) { const sheet = thing.actor.figure === 'paper' || thing.actor.figure === 'iou', t = clamp(q.t / q.seconds), low = thing.ground, from = q.from ?? low; thing.high = sheet ? mix(from, low, smooth(t)) : t < .5 ? mix(from, low, (t * 2) ** 2) : low + .12 * sin((t - .5) * TAU) * (1 - t); if (sheet) { thing.x += sin(t * 9) * .3 * dt; thing.turn += dt * 1.4 * (1 - t) } }
      if (q.t >= q.seconds) { if (thing) thing.falls = false; done() }
    } else done()
  }
  private kindle(r: Role, q: Task, dt: number, done: () => void) {
    const lamp = q.what ?? this.lamp(r, q.to), { d } = r
    if (!lamp) { done(); return }
    q.what = lamp
    if (!r.alive) { lamp.goal = 1; if (lamp.lit > .8) d.start = 1; this.event = { x: lamp.x, y: lamp.y, high: lamp.actor.figure === 'gate' ? 3 : 1.6, till: this.now + 3 }; done(); return }
    const dx = lamp.x - r.x, dy = lamp.y - r.y, far = hypot(dx, dy), giant = r.figure.r > 3
    if (!giant && far > 1.35 && !q.path) { q.path = []; r.queue.unshift({ does: 'walk', to: [r.x + dx * (1 - .85 / far), r.y + dy * (1 - .85 / far)], wait: 0, t: 0, seconds: 0 }); q.t = 0; return }
    if (!giant) { r.turn += clamp(round(atan2(dy, dx) - r.turn), -dt * 5, dt * 5); r.home = r.turn }
    const at = giant ? 1.7 : .75, end = giant ? 3.6 : 1.7
    d.high = clamp(lamp.figure.hung ? 1.75 : lamp.actor.figure === 'lampstand' ? 1.5 : lamp.high - r.ground + .22, .3, 1.8); d.reach = smooth(q.t / at) * smooth((end - q.t) / .7); r.aim = { x: lamp.x, y: lamp.y, high: lamp.eyes }
    if (q.t >= at) { lamp.goal = 1; if (!this.event || this.event.x !== lamp.x) this.event = { x: lamp.x, y: lamp.y, high: 1.6, till: this.now + 3 } }
    if (q.t >= end) { d.reach = 0; r.aim = null; done() }
  }
  /** Breath, light, words, looks and moods: what goes on by itself. */
  private live(r: Role, dt: number, words: Beat['words'], speaker: Role | null, snap: boolean) {
    const { d, actor: { figure } } = r, rate = snap ? 1e6 : 1, t = snap ? 1 : dt
    // Whoever is asleep breathes slowly. A line of his own wakes him, unless it is a snore.
    if (r.asleep && words && r === speaker && !SNORE.test(words.say.zh)) r.asleep = false
    d.now += dt * (r.asleep ? .5 : 1)
    // ---- light
    const slow = figure === 'gate' ? 3.2 : .55
    r.lit = snap ? r.goal : step(r.lit, r.goal, dt / (r.goal > r.lit ? slow : figure === 'gate' ? .7 : .3)); d.lit = r.lit
    if (figure === 'door') { const open = r.busy || this.roles.some(p => p.alive && p.here && abs(p.x - r.x) < .75 && abs(p.y - r.y) < 1.05 && (p.goes || snap)); d.work = snap ? open ? 1 : 0 : near(d.work, open ? 1 : 0, open ? 5 : 2.6, dt); if (r.busy && this.roles.some(p => p.alive && p.here && p.y < r.y - .4 && p.y > r.y - 1.6 && p.goes)) r.busy = false }
    if (!r.alive && figure !== 'recorder') { if (figure !== 'door') { d.work = near(d.work, r.busy ? 1 : 0, 4 * rate, t); if (r.busy) d.worked += dt } if (r.figure.swivel !== undefined) d.yaw = -r.swing; d.start = near(d.start, 0, 2.2, dt); if (r.flies && !r.queue.length) d.walk = this.site.room ? 0 : .4; return }
    if (!r.here && !snap) return
    // ---- words
    const speaks = r === speaker && !!words, text = words ? words.say.zh : ''
    if (speaks) { r.heard += dt; d.said += dt } else r.heard = 0
    const talks = speaks && r.heard < speaking(text) ? 1 : 0
    d.talk = near(d.talk, talks, 9 * rate, t); d.mouth = near(d.mouth, talks * max(0, .32 + .46 * sin(d.said * 12.6 + r.seed) + .4 * drift(d.said * 6.5, r.seed)), 24 * rate, t)
    if (!r.alive) { d.work = near(d.work, r.busy ? 1 : 0, 4 * rate, t); return }
    const beat = Math.floor(d.now / 3.3), late = d.now - beat * 3.3 - hash(beat + r.seed) * 2.4; r.shut = near(r.shut, r.asleep ? 1 : 0, (r.asleep ? 2.6 : 9) * rate, t); d.blink = max(r.shut, late > 0 && late < .17 ? sin(late / .17 * PI) : 0)
    d.read = near(d.read, r.reads && !r.goes ? 1 : 0, 4 * rate, t); d.hold = near(d.hold, this.roles.some(q => q.hand === r && q.here && q.grip > .3 && LEVEL.has(q.actor.figure)) ? 1 : 0, 6 * rate, t)
    d.work = near(d.work, r.busy && !r.reads ? speaks ? .55 : r.job ? .95 : .8 : 0, 5 * rate, t); if (r.busy) d.worked += dt * (.35 + .65 * (1 - d.talk))
    d.start = near(d.start, 0, d.start > .5 ? 1.1 : 2.4, dt)
    // ---- the mood of whoever speaks reaches the others, only softer
    const own = r.asleep ? 'calm' : words && speaks ? words.mood ?? 'calm' : null, others = words && speaker && !speaks ? words.mood ?? 'calm' : null
    MOODS.forEach((m, k) => {
      const goal = own ? m === own ? 1 : 0 : others ? m === 'calm' ? .5 : others === 'glad' ? m === 'glad' ? .3 : m === 'warm' ? .2 : 0 : m === others ? .5 : 0 : -1
      if (goal >= 0) r.mood[k] = goal; else if (!words) r.mood[k] = near(r.mood[k], k ? 0 : 1, .22, dt)
      d.mood[k] = near(d.mood[k], r.mood[k], 6 * rate, t)
    })
    const sum = d.mood.reduce((a, b) => a + b, 0) || 1; for (let k = 0; k < 6; k++) d.mood[k] /= sum
    // ---- where he looks
    let goal: { x: number; y: number; high: number } | null = r.aim, lure = 0
    if (r.asleep) { d.yaw = near(d.yaw, r.seed % 2 ? .2 : -.2, 1.8 * rate, t); d.pitch = near(d.pitch, -.5, 1.8 * rate, t); return }
    // Whoever reads looks up only now and then, and aloud he does it so that one sees his face.
    const viewer = atan2(this.eye[1] - r.y, this.eye[0] - r.x)
    if (r.reads && !r.goes && drift(d.now * .45, r.seed + 23) < (speaks ? .1 : .55)) {
      this.lean(r, viewer, speaks ? .8 : 1.15, speaks ? 2 : 1, 2, dt, snap); const cam = round(r.turn - viewer)
      d.yaw = near(d.yaw, speaks ? clamp(cam * .5, -.4, .4) : .1 * sin(d.now * 1.7), 5 * rate, t); d.pitch = near(d.pitch, speaks ? -.32 : -.55, 5 * rate, t); return
    }
    if (!goal && r.busy && r.job && !speaks) goal = { x: r.job.x, y: r.job.y, high: r.job.high + (r.job.figure.top?.[0] ?? r.job.figure.eyes) * r.job.size }
    if (!goal && speaker && !speaks) goal = { x: speaker.x, y: speaker.y, high: speaker.eyes }
    if (!goal && speaks) { const to = this.last && this.last !== r && this.last.here && hypot(this.last.x - r.x, this.last.y - r.y) < 9 ? this.last : this.nearest(r); if (to) goal = { x: to.x, y: to.y, high: to.eyes }; lure = .32 }
    if (!goal && this.event && this.now < this.event.till) goal = this.event
    if (!goal && !speaker && this.last && this.last !== r && this.last.here) goal = { x: this.last.x, y: this.last.y, high: this.last.eyes }
    const { neck = 1.45, away = .8 } = r.figure
    let look: number | null = null, pitch = 0
    if (goal) {
      const dx = goal.x - r.x, dy = goal.y - r.y
      look = atan2(dy, dx); pitch = atan2(goal.high - r.eyes, max(.35, hypot(dx, dy)))
      // Whoever speaks never turns his back on the viewer, whomever he speaks to.
      if (lure) { look = viewer + clamp(round(look + round(viewer - look) * lure - viewer), -away, away); pitch = clamp(pitch * .8, r.figure.eyes > 1.2 && r.figure.eyes < 2.3 ? -.3 : -.6, .5) }
      if (abs(round(r.home - look)) > 2.3 && !speaks && !r.aim) { look = null; pitch = 0 }
    } else if (speaks) look = viewer + clamp(round(r.turn - viewer) * .58, -away, away)
    // Whoever stands about turns a little of himself as well, but stays where the scene has put him.
    this.lean(r, look, neck * .5, speaks ? 2 : .75, speaks ? 2.6 : 1.5, dt, snap)
    const yaw = look === null ? drift(d.now * .13, r.seed + 9) * (r.goes ? .15 : .3) : round(r.turn - look)
    d.yaw = near(d.yaw, clamp(yaw, -1.45, 1.45), 5.5 * rate, t); d.pitch = near(d.pitch, clamp(pitch, -.7, .6), 5.5 * rate, t)
  }
  /** Turns the whole body towards something as far as the head alone would not do, and back again. Whoever sits or works cannot turn much. */
  private lean(r: Role, look: number | null, own: number, most: number, fast: number, dt: number, snap: boolean) {
    if (r.queue.length || r.goes || r.figure.r >= 1.3) return
    const off = look === null ? 0 : round(r.home - look), limit = r.seat ? r.figure.perch ? 1.2 : .3 : r.busy && r.job ? .35 : most, turn = round(r.home - Math.sign(off) * clamp(abs(off) - own, 0, limit) - r.turn)
    if (abs(turn) < .015) return
    r.turn += snap ? turn : clamp(turn, -dt * fast, dt * fast)
    if (!snap && abs(turn) > .25 && !r.seat) { r.d.walk = max(r.d.walk, .22); r.d.gait += dt * .8 }
  }
  private nearest(r: Role): Role | null { return this.roles.filter(q => q !== r && q.alive && q.here && q.figure.r < 5 && (this.scene.shots[this.shot]?.lines.some(l => this.voice(l.who) === q) || q.actor.figure in CAST) && hypot(q.x - r.x, q.y - r.y) < 5).sort((a, b) => hypot(a.x - r.x, a.y - r.y) - hypot(b.x - r.x, b.y - r.y))[0] ?? null }
}
