// Buildings and places as they stand on the field: how much of them is up, which way their guns point, how badly they are
// damaged, and what becomes of them when they fall.
import { hallStage } from '../content'
import type { Battle, Struct } from '../engine'
import { W } from '../maps'
import type { Spot } from '../missions/kit'
import { SOLID } from '../sites'
import { THINGS, type ThingId } from '../things'
import type { RaceId, Side } from '../types'
import { lookOf, type Kit } from './kit'
import { stand, type Solids, type Stand } from './solid'
import { ACTIVE, DONE, FORMS, IDLE, LOST, modelOfThing, type Figure } from './things'
import type { Seen } from './veils'

/** How much larger a building is at each level; cores have six of them and grow by themselves. */
const SIZES = [1, 1.04, 1.08, 1.12]
/** Seconds until a new building or level stands. */
const RISING = 1.5
/** How far a platform of the top level reaches beyond the footprint. */
export const RIM = .9
const REMAINS = 21
/** Seconds in which a thing of a task that is taken away without a fight turns to light again, and those a quarry machine needs to lift its arm. */
const FADING = 1.3, LIFTING = 5.2
/** How long a load of light is on its way to a shelter, in seconds. */
const LENDING = 4.4
/** The numbers of the shapes a task speaks of. */
const SHAPED: Readonly<Record<string, number>> = { circle: 1, triangle: 2, square: 3 }
/** How the others turn up where a task says that somebody is about to land: from below, out of the light, or with flares from above. */
const ARRIVALS: Partial<Record<RaceId, number>> = { swarm: 2, radiant: 4 }
const STATES = { lost: LOST, idle: IDLE, active: ACTIVE, done: DONE } as const
/** How fast whatever turns in a thing turns while it is at work, in radians a second. */
const PACE: Partial<Record<ThingId, number>> = { relay: .42, lighthouse: .62, marker: .5, landing: .35, machine: 2.1, seal: .7 }
/** How fast a thing passes from one state into another. The towers have a beat to keep. */
const PASSING = 2.6, PROMPT: Partial<Record<ThingId, number>> = { echo: 6, marker: 4 }
/** These look where their gun or their arm points, so nothing else may turn them. */
const AIMING: ReadonlySet<string> = new Set<ThingId>(['quarry', 'gunpit'])
/** These look the way their side looks; all others show their face to whoever looks at the field. */
const FRONTAL: ReadonlySet<string> = new Set<ThingId>(['post', 'gunpit', 'quarry'])
/** What a thing of a task is besides being a building: which one, of which kind, what the task says about it, since when it has been fading away, and where the light it is
 * lent comes from, how much of it is flowing, for how long still, and what state it was in before. */
interface Task { id: ThingId; form: number; spot: Spot | null; struct: Struct | null; faded: number; from: readonly [number, number, number] | null; flow: number; left: number; was: number }
interface Work { task?: Task; /** It stands in something of a task and needs no plinth of its own. */ bare?: boolean; model: string; level: number; base: string; baseLevel: number; baseSize: number; stand: Stand; grown: number; old: { model: string; level: number; size: number } | null; tall: number; hp: number; firedAt: number; flashedAt: number }
export const modelOf = (s: Struct, battle: Battle) => s.kind === 'core' ? 'core-' + battle.sides[s.side as Side].race.id : s.kind === 'turret' ? 'outpost' : s.kind === 'thing' ? modelOfThing(s.thing ?? '') : s.def ? lookOf(s.def) : 'ancient'
/** How far a spot has got; whatever is done is done to the end, and whatever says nothing has not begun. The strength of a workbench says nothing about its stages. */
const shareOf = ({ work, share, state, struct }: Spot, look: ThingId) => Math.max(0, Math.min(1, work ?? (look === 'bench' && struct !== undefined ? undefined : share) ?? (state === 'done' ? 1 : 0)))
const near = (from: number, to: number, by: number) => { const v = from + (to - from) * (1 - Math.exp(-by)); return Math.abs(to - v) < .002 ? to : v }
const turned = (from: number, to: number) => { const d = to - from; return d - Math.round(d / (Math.PI * 2)) * Math.PI * 2 }

export class Works {
  /** Scenery of a task by its key, and things that are fading away. */
  private readonly props = new Map<string, Work>(); private readonly fading: Work[] = []; private side: Side = 0; private yaw = 0
  /** Where an arm has just come down on the rock. */
  readonly bites: { x: number; y: number }[] = []
  /** Told in every frame where something stands on the ground, how far it reaches and how much of it is there. */
  onGround: ((x: number, y: number, r: number, share: number) => void) | null = null
  private readonly works = new Map<number, Work>(); private readonly places: Work[]; private readonly fallen: { work: Work; at: number }[] = []
  /** Knows nothing yet of what stands on the field: that takes some time, see `fill`. */
  constructor(private readonly battle: Battle, private readonly kit: Kit, private readonly solids: Solids) { this.places = battle.contest.sites.map(site => this.raise(site.x, site.y, site.owner, this.facing(site.x, site.y, 2))) }
  /** Sets up everything that already stands there, one after the other, so that whoever opens a battle can draw something in between. */
  *fill(): Generator<void> {
    yield* this.settling(true)
    for (const list of [this.works.values(), this.places]) for (const { model, level, base, baseLevel } of list) { this.solids.ready(model, level); yield; if (base) { this.solids.ready(base, baseLevel); yield } }
  }
  private raise(x: number, y: number, side: number, turn: number): Work { return { model: '', level: 0, base: '', baseLevel: 1, baseSize: 0, stand: stand({ x, z: y, side, turn, aim: 0, seed: (x * .173 + y * .37) % 1 }), grown: RISING, old: null, tall: 1, hp: 0, firedAt: -99, flashedAt: -99 } }
  /** Buildings look towards the field in front of their base, places along the road. */
  private facing(x: number, y: number, side: number) {
    const { field } = this.battle
    if (side < 2) { const [ax, ay] = field.ahead[side]; return Math.atan2(ay, ax) }
    const c = Math.floor(y) * W + Math.floor(x), [fx, fy] = field.at(field.way[c], 0, field.road[c])
    return Math.hypot(fx - x, fy - y) > .5 ? Math.atan2(fy - y, fx - x) : 0
  }
  /** Along the road at a spot in the middle of it, back towards where the player's people come from. */
  private back(x: number, y: number) {
    const { field } = this.battle, c = Math.floor(y) * W + Math.floor(x), way = field.way[c] ?? .5, road = field.road[c] ?? 0, [ax, ay] = field.at(Math.max(0, way - .03), 0, road), [bx, by] = field.at(Math.min(1, way + .03), 0, road)
    return (Math.atan2(ay - by, ax - bx) + (this.side ? Math.PI : 0)) || 0
  }
  /** The face of a thing, for a picture that is turned by `yaw`: towards whoever looks, and from there a little towards the road or, in the middle of it, towards home. */
  private front(x: number, y: number) { const down = Math.atan2(Math.cos(this.yaw), -Math.sin(this.yaw)), to = turned(down, this.facing(x, y, 2) || this.back(x, y)); return down + Math.max(-.6, Math.min(.6, to)) + ((x * 7.3 + y * 3.1) % 1 - .5) * .24 }
  private show(work: Work, model: string, level: number, race: string, r: number, core: boolean, grow: boolean) {
    if (work.model === model && work.level === level) return
    if (!this.kit.has(model)) model = 'ancient'
    const size = core ? 1 : SIZES[Math.min(3, level - 1)]
    if (grow && work.model) work.old = { model: work.model, level: work.level, size: work.stand.size }
    work.model = model; work.level = level; work.stand.size = size; work.grown = grow ? 0 : RISING; work.stand.rise = grow ? 0 : 99
    work.tall = this.kit.shape(model, level).tall * size
    work.base = r ? 'plinth-' + race : ''; work.baseLevel = core ? Math.ceil(level / 1.5) : level; work.baseSize = (r + (core ? 1.2 : RIM)) / 3.1
  }
  /** After the steps of a frame: whatever has been built, has grown or has fallen. */
  settle() { for (const _ of this.settling(false)); }
  private *settling(fresh: boolean): Generator<void> {
    const { battle, works } = this
    for (const s of battle.structs) {
      let work = works.get(s.id)
      if (!work) { work = this.raise(s.x, s.y, s.side, s.kind === 'thing' && !FRONTAL.has(s.thing ?? '') ? this.front(s.x, s.y) : this.facing(s.x, s.y, s.side)); work.hp = s.hp; works.set(s.id, work); if (s.kind === 'thing') this.employ(work, s.thing as ThingId, s.level, s); for (let k = this.fallen.length - 1; k >= 0; k--) { const { stand: o } = this.fallen[k].work; if (Math.hypot(o.x - s.x, o.z - s.y) < s.r + 2) this.fallen.splice(k, 1) } }
      if (work.task) this.present(work, modelOf(s, battle), s.r, !fresh)
      else this.show(work, modelOf(s, battle), s.def?.kind === 'hall' ? hallStage(s.def, battle.sides[s.side as Side].done) : s.level, s.side === 2 ? 'neutral' : battle.sides[s.side].race.id, s.kind === 'turret' ? 0 : s.r, s.kind === 'core', !fresh)
      yield
    }
    for (const [id, work] of works) if (!battle.structById(id)?.alive) { works.delete(id); if (work.task?.struct && work.task.struct.hp > 0) this.fading.push(work); else if (work.model) { work.old = null; work.stand.rise = 99; work.stand.wear = 1; this.fallen.push({ work, at: 0 }) } }
    for (const [k, site] of battle.contest.sites.entries()) { this.show(this.places[k], site.def.id, site.level, 'neutral', SOLID, false, !fresh); yield }
  }
  // ---- the things of a task ---------------------------------------------------------------------
  private employ(work: Work, id: ThingId, form: number, struct: Struct | null) { work.task = { id, form, spot: null, struct, faded: 0, from: null, flow: 0, left: 0, was: ACTIVE }; work.stand.state = ACTIVE; work.stand.share = struct ? 1 : 0; if (id === 'quarry') work.stand.kick = 1 }
  private present(work: Work, model: string, r: number, grow: boolean) {
    const { task, stand: o } = work, form = Math.max(1, Math.min(FORMS[task!.id] ?? 1, task!.form)); if (work.model && work.level === form && o.size === r) return
    this.show(work, model, form, 'neutral', 0, false, grow); o.size = this.kit.has(model) && THINGS[task!.id] ? r / THINGS[task!.id].r : 1; work.tall = this.kit.shape(work.model, work.level).tall * o.size
  }
  /** What the task says about its things: how each of them fares, and which scenery stands where. Whatever is no longer on the list fades away. */
  tasks(spots: readonly Spot[], side: Side, fresh: boolean, yaw = 0) {
    this.side = side; this.yaw = yaw
    const many = new Map<string, number>(), here = new Set<string>()
    for (const work of this.works.values()) if (work.task) work.task.spot = null
    for (const spot of spots) {
      const own = spot.struct === undefined ? undefined : this.works.get(spot.struct)?.task, look = own?.id ?? spot.look; if (!look) continue
      // The third of the echo towers on the list is the square one, unless the task says otherwise.
      const nth = (many.get(look) ?? 0) + 1, form = spot.form ?? SHAPED[spot.glyph ?? ''] ?? (look === 'landing' ? spot.kind === 'danger' ? ARRIVALS[this.battle.sides[1 - side].race.id] ?? 3 : 1 : undefined); many.set(look, nth)
      if (own) {
        const { stand: o } = this.works.get(spot.struct!)!; own.spot = spot; if (FORMS[look]) own.form = form ?? (own.struct!.level > 1 ? own.struct!.level : nth)
        // Before the first list nobody knew how the picture lies.
        if (fresh && !FRONTAL.has(look)) o.turn = this.front(spot.x, spot.y)
        if (fresh) { own.was = o.state = STATES[spot.state ?? 'active']; o.share = shareOf(spot, look) }
        if (spot.turn !== undefined) o.turn = spot.turn
        continue
      }
      if (!spot.look || !THINGS[look]) continue
      const within = spot.struct === undefined ? undefined : this.works.get(spot.struct); if (within) within.bare = true
      here.add(spot.key); let work = this.props.get(spot.key)
      if (work && work.task!.id !== look) { this.fading.push(work); this.props.delete(spot.key); work = undefined }
      if (!work) { this.props.set(spot.key, work = this.raise(spot.x, spot.y, 2, spot.turn ?? within?.stand.turn ?? (FRONTAL.has(look) ? this.facing(spot.x, spot.y, side) : this.front(spot.x, spot.y)))); this.employ(work, look, 1, null); work.task!.was = work.stand.state = STATES[spot.state ?? 'active']; work.stand.share = shareOf(spot, look) }
      const { task, stand: o } = work; task!.spot = spot; task!.form = form ?? nth; o.x = spot.x; o.z = spot.y; if (spot.turn !== undefined) o.turn = spot.turn
      this.present(work, modelOfThing(look), THINGS[look].r * Math.max(.75, Math.min(1.3, spot.r / THINGS[look].r)), !fresh && spot.state !== 'lost')
    }
    for (const [key, work] of this.props) if (!here.has(key)) { this.props.delete(key); this.fading.push(work) }
  }
  /** State and progress move on without a jump, and whatever turns in a thing turns only while it is at work. */
  private pose(work: Work, step: number) {
    const { stand: o, task } = work, { id, spot, struct } = task!, goal = STATES[spot?.state ?? 'active'], share = spot ? shareOf(spot, id) : struct ? struct.hp / struct.max : 1, on = Math.max(0, Math.min(1, ((o.state ?? goal) - 1.2) / .7))
    // In a shelter one window lights up after the other.
    o.state = near(o.state ?? goal, goal, step * (PROMPT[id] ?? PASSING)); o.share = near(o.share ?? share, share, step * (id === 'refuge' ? .85 : 4.5))
    if (!struct) {
      // Whoever holds it can be told from its colours, as with all places; what threatens belongs to the others.
      const kind = spot?.kind; o.side = goal <= IDLE ? 2 : kind === 'target' || kind === 'danger' ? 1 - this.side : this.side
      o.wear = near(o.wear, goal === LOST ? .72 : 0, step * 1.4)
    } else if (id === 'shoulder') o.wear = near(o.wear, share < .995 ? .3 + .68 * (1 - share) : 0, step * 3)
    if (!AIMING.has(id)) o.aim += step * (PACE[id] ?? 0) * on * (id === 'machine' ? .3 + .7 * o.share : 1)
    // A wick shines as long as it is connected to the core that lends it light. A shelter gets one load, from the well it was gathered at, and keeps it.
    if (id === 'wick' || id === 'refuge') {
      if (id === 'refuge') { if (goal === DONE && task!.was < DONE && step) task!.left = LENDING; task!.left = Math.max(0, task!.left - step) }
      task!.flow = near(task!.flow, Number(id === 'wick' ? goal === ACTIVE : task!.left > 0), step * 2.4)
      if (task!.flow) { const { core } = this.battle.sides[this.side], well = id === 'refuge' ? this.battle.contest.sites.find(site => site.def.id === 'well') : undefined; task!.from = well ? [well.x, this.places[well.index].tall * .8, well.y] : [core.x, (this.works.get(core.id)?.tall ?? 6) * .82, core.y] } else task!.from = null
    }
    if (step) task!.was = goal
  }
  /** All things of the task, for whatever shines through or around them. */
  *shown(): Generator<Seen> {
    for (const list of [this.works.values(), this.props.values(), this.fading]) for (const { task, model, level, stand: o, tall } of list) {
      if (!task) continue
      const shape = this.kit.shape(model, level); if (shape.forged) yield { thing: task.id, level, glows: (shape as Figure).glows, stand: o, tall, from: task.from, flow: task.flow }
    }
  }
  /** What the task says about a building, if it says anything. */
  aboutOf(id: number) { return this.works.get(id)?.task?.spot ?? null }
  /** How high a spot of the task reaches: its sign floats above that. */
  heightOf(spot: Spot) { return (spot.struct === undefined ? this.props.get(spot.key) : this.works.get(spot.struct))?.tall ?? 0 }
  /** A door opens, a gift goes out. */
  kick(id: number) { const work = this.works.get(id); if (work) work.stand.kick = 1 }
  kickPlace(index: number) { this.places[index].stand.kick = 1 }
  /** Where the shots of a building leave it right now. */
  mouth(id: number, out: number[]): boolean {
    const work = this.works.get(id)
    if (!work) return false
    return this.lip(work, out)
  }
  private lip(work: Work, out: number[]) {
    const list = this.kit.muzzles(work.model, work.level), { stand: o } = work
    if (!list.length) { out[0] = o.x; out[1] = work.tall * .8; out[2] = o.z; return true }
    const { at, turns } = list[Math.floor(Math.random() * list.length)], a = o.turn + (turns ? o.aim : 0), c = Math.cos(a), s = Math.sin(a), k = o.size
    out[0] = o.x + (at[0] * c - at[2] * s) * k; out[1] = at[1] * k; out[2] = o.z + (at[0] * s + at[2] * c) * k
    return true
  }
  barrel(index: number, out: number[]) { return this.lip(this.places[index], out) }
  tallOf(id: number) { return this.works.get(id)?.tall ?? 3 }
  tallAt(index: number) { return this.places[index].tall }
  /** `step` is the time that has passed on the field, `real` the time in front of the screen: new buildings also rise during a pause. */
  frame(step: number, real: number) {
    const { battle, solids } = this, ease = Math.min(1, step * 5)
    const put = (work: Work) => {
      const { stand: o } = work
      if (work.grown < RISING) { work.grown += step || real; if (work.grown >= RISING) { o.rise = 99; work.old = null } else o.rise = work.tall * 1.12 * (work.grown / RISING) ** .85 }
      if (work.task?.id !== 'quarry') o.kick = Math.max(0, o.kick - step * (.6 + o.kick * 5)); o.flash = Math.max(0, o.flash - step * 6)
      solids.put(work.model, work.level, o)
      if (work.old) solids.put(work.old.model, work.old.level, { ...o, size: work.old.size, rise: 99 })
      if (!work.bare) this.onGround?.(o.x, o.z, work.base ? work.baseSize * 3.1 : work.task ? THINGS[work.task.id].r * o.size : 1.7 * o.size, Math.min(1, work.grown / RISING) * (work.task?.faded ? Math.max(0, 1 - work.task.faded / FADING) : 1))
      if (work.base && !work.bare) solids.put(work.base, work.baseLevel, { ...o, size: work.baseSize, wear: Math.min(.5, o.wear * .7), rise: work.old ? 99 : o.rise * 2.5 })
    }
    for (const [id, work] of this.works) {
      const s = battle.structById(id); if (!s) continue
      const { stand: o } = work
      if (s.hp < work.hp - s.max * .0015 && battle.time > work.flashedAt + .35) { o.flash = .6; work.flashedAt = battle.time }
      work.hp = s.hp; o.side = s.side; o.wear += (Math.max(0, 1 - s.hp / s.max) * .97 - o.wear) * ease
      if (work.task?.id === 'quarry') {
        // Up it goes slowly, and down at once.
        const since = battle.time - s.firedAt; o.kick = since < .6 ? Math.max(0, o.kick - step * 8) : near(o.kick, Math.min(1, (since - .4) / LIFTING), step * 5)
        if (s.firedAt !== work.firedAt) { work.firedAt = s.firedAt; if (since < 1) { const d = Math.hypot(s.aimX - s.x, s.aimY - s.y) || 1; this.bites.push({ x: s.x + (s.aimX - s.x) / d * 4.1 * o.size, y: s.y + (s.aimY - s.y) / d * 4.1 * o.size }) } }
      }
      if (s.firedAt !== work.firedAt) { work.firedAt = s.firedAt; o.kick = 1 }
      if (work.task) this.pose(work, step)
      if (battle.time - s.firedAt < 4 || work.task?.id === 'quarry' && s.aimX) o.aim += turned(o.turn + o.aim, Math.atan2(s.aimY - s.y, s.aimX - s.x)) * Math.min(1, step * 8)
      o.power = s.retool ? .25 + .2 * Math.sin(battle.time * 9) : 1
      put(work)
    }
    for (const work of this.props.values()) { this.pose(work, step); put(work) }
    for (let k = this.fading.length - 1; k >= 0; k--) { const work = this.fading[k], at = work.task!.faded += step || real; if (at > FADING) { this.fading.splice(k, 1); continue } work.stand.rise = work.tall * (1 - at / FADING) ** 1.4; work.grown = RISING; put(work) }
    this.places.forEach((work, k) => {
      const site = battle.contest.sites[k], { stand: o } = work
      o.side = site.owner; o.power = site.owner === 2 ? .55 : 1
      if (site.def.id === 'skygun' && (site.aimX !== site.x || site.aimY !== site.y)) o.aim += turned(o.turn + o.aim, Math.atan2(site.aimY - site.y, site.aimX - site.x)) * Math.min(1, step * 5)
      put(work)
    })
    for (let k = this.fallen.length - 1; k >= 0; k--) {
      const fall = this.fallen[k]; fall.at += step
      if (fall.at > REMAINS) { this.fallen.splice(k, 1); continue }
      const { work } = fall; work.stand.gone = Math.max(.001, fall.at); solids.put(work.model, work.level, work.stand)
      if (work.base) solids.put(work.base, work.baseLevel, { ...work.stand, size: work.baseSize })
    }
  }
  /** Buildings that are badly damaged, for smoke and flames. */
  *ailing(): Generator<[Struct, Work]> { for (const [id, work] of this.works) { const s = this.battle.structById(id); if (s && work.stand.wear > .3 && work.task?.id !== 'shoulder') yield [s, work] } for (const { work, at } of this.fallen) if (at < 9) yield [{ x: work.stand.x, y: work.stand.z, r: 2.2, side: work.stand.side } as Struct, work] }
}
