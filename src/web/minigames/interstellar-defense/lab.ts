// The training ground: two squads of one race against the very same enemy, one trial after the other, with the same dice on the same ground.
// Everything here runs without a screen. A trial is an ordinary battle (`session.ts`) in which nobody leads, nobody builds and no gun of a
// core or a place fires; the squads are set down where the two armies would meet and then do what they always do. What is told about it
// comes from the facts of `witness.ts` and from nothing else. None of it is ever written down: no stars, no achievements, nobody counts as met.
import { MOST_SEED } from './codes'
import { ARMS, biteOf, GEAR_WORTH, IS_AIR, LEANS, LEVEL_OUTPUT, MAIN_ARM, outputOf, periodOf, RACES, RADIUS, SKILL_ARM, SPARK, squadPower, STRIKES, STRUCK, unitIndex, UNITS } from './content'
import { CAPACITY, DIG, FRONT, HELD, LIVING, STAND } from './crowd'
import type { Battle } from './engine'
import type { Ledger } from './ledger'
import { H, W, type Field } from './maps'
import { aideOf, type Plan } from './plan'
import { judge } from './radar'
import { Session } from './session'
import { t, type BuildDef, type Crew, type RaceDef, type RaceId, type Side, type Text, type Weapon } from './types'
import { hyp } from './vec'
import { BURSTING, CHARGING, FALLING, MIRRORED, SPIKES, VOLLEY, Witness, type Coming, type Mending, type Relay } from './witness'

// ---------------------------------------------------------------- what is set up
/** A squad, the level of the camp it comes from, and how far everybody in it has been drilled. */
export interface Team { crew: string; level: number; rank: number }
export type Who = 'a' | 'b'
export type Post = Who | 'foe'
/** `time`: every camp works for the same seconds. `heads`: everybody sends as many heads. */
export type Match = 'time' | 'heads'
export type Place = 'road' | 'bridge'
export interface Setup { a: Team; b: Team; foe: Team; match: Match; /** Squads the enemy sends. */ squads: number; place: Place; seed: number }

export interface Camp { race: RaceDef; def: BuildDef; crew: Crew }
/** Every squad there is, by its id. */
export const CAMPS: ReadonlyMap<string, Camp> = new Map(RACES.flatMap(race => race.builds.flatMap(def => (def.crews ?? []).map((crew): [string, Camp] => [crew.id, { race, def, crew }]))))
export const campOf = (team: Team) => CAMPS.get(team.crew)!
export const crewsOf = (race: RaceId) => [...CAMPS.values()].filter(camp => camp.race.id === race)
export const LEVELS = [1, 2, 3, 4] as const, DRILLS = [0, 1, 2, 3] as const, SQUADS = [1, 2, 3, 4, 6, 8] as const
export const PLACES: readonly Place[] = ['road', 'bridge']
/** The kind of soldier that makes up most of a squad. */
export const mainOf = ({ troops }: Crew) => troops.reduce((best, squad) => squad.count * UNITS[unitIndex.get(squad.unit)!].power > best.count * UNITS[unitIndex.get(best.unit)!].power ? squad : best).unit
/** The squad that brings a kind of soldier onto the field, the one that has most of him. Little ones come with whoever they come out of. */
export function crewWith(unit: string): Camp | undefined {
  const id = unit === 'larva' ? 'brood' : unit === 'shard' ? 'splitter' : unit
  let best: Camp | undefined, most = 0
  for (const camp of CAMPS.values()) {
    const squad = camp.crew.troops.find(o => o.unit === id), share = squad ? squad.count * UNITS[unitIndex.get(id)!].power / squadPower(camp.crew) : 0
    if (share > most) { most = share; best = camp }
  }
  return best
}
/** What a squad is made of, as shares of its strength. */
export function mixOf(crew: Crew) {
  const mix = new Float32Array(UNITS.length), all = squadPower(crew)
  for (const { unit, count } of crew.troops) { const type = unitIndex.get(unit)!; mix[type] += count * UNITS[type].power / all }
  return mix
}
/** How much better than usual a squad does against another one in whole battles, by the measured table. */
export const measured = (team: Team, foe: Team) => judge(mixOf(campOf(foe).crew), campOf(team).crew)
/** The squads of a race by what the measured table says about them against somebody, the best one first. */
export const ranking = (race: RaceId, foe: Team) => crewsOf(race).map(camp => ({ camp, value: judge(mixOf(campOf(foe).crew), camp.crew) })).sort((a, b) => b.value - a.value)
/** The squad to put beside another one: whoever the table recommends most, or the plainest one if it recommends nobody. */
export function rivalOf(crew: string, foe: Team): string {
  const { race } = CAMPS.get(crew)!, [best] = ranking(race.id, foe).filter(({ camp }) => camp.crew.id !== crew)
  return best.value > 0 ? best.camp.crew.id : crewsOf(race.id).find(camp => camp.crew.id !== crew)!.crew.id
}

// ---------------------------------------------------------------- how many march
export interface Force { troops: { type: number; count: number }[]; heads: number; strength: number; /** How much more than its camp sends in the same time, as a share: soldiers cannot be cut in pieces. */ off: number }
/** Seconds the enemy's camp needs for its squads. */
export const secondsOf = ({ foe, squads }: Setup) => squads * periodOf(campOf(foe).def, campOf(foe).crew) / LEVEL_OUTPUT[foe.level - 1]
function forceOf(team: Team, seconds: number, heads: number | null): Force {
  const { def, crew } = campOf(team), worth = GEAR_WORTH[team.level - 1], paid = seconds * outputOf(def, team.level), kinds = crew.troops.map(({ unit, count }) => ({ type: unitIndex.get(unit)!, count })), size = kinds.reduce((sum, o) => sum + o.count, 0)
  const wanted = kinds.map(({ count }) => heads === null ? seconds * LEVEL_OUTPUT[team.level - 1] / periodOf(def, crew) * count : heads * count / size)
  // Of all ways to round up or down the one that comes closest to the price, or that gives just as many heads, without changing the squad much.
  let best: number[] = [], least = Infinity
  for (let bits = 0; bits < 1 << kinds.length; bits++) {
    const list = wanted.map((n, k) => Math.floor(n + 1e-6) + (bits >> k & 1)), strength = list.reduce((sum, n, k) => sum + n * UNITS[kinds[k].type].power, 0) * worth, sum = list.reduce((a, b) => a + b, 0)
    if (!sum || heads !== null && sum !== heads) continue
    const cost = (heads === null ? Math.abs(strength / paid - 1) : 0) + list.reduce((all, n, k) => all + (n - wanted[k]) ** 2, 0) * .01
    if (cost < least - 1e-9) { least = cost; best = list }
  }
  const troops = kinds.map(({ type }, k) => ({ type, count: best[k] })), strength = troops.reduce((sum, { type, count }) => sum + count * UNITS[type].power, 0) * worth
  return { troops, heads: best.reduce((a, b) => a + b, 0), strength, off: strength / paid - 1 }
}
/** Who marches on each side. The enemy always sends whole squads. */
export function forces(setup: Setup): Record<Post, Force> {
  const seconds = secondsOf(setup), foe = forceOf(setup.foe, seconds, null), heads = setup.match === 'heads' ? foe.heads : null
  return { foe, a: forceOf(setup.a, seconds, heads), b: forceOf(setup.b, seconds, heads) }
}
/** How unequal the two prices are for so many squads of the enemy. */
const unfair = (setup: Setup) => { const { a, b } = forces(setup); return Math.max(Math.abs(a.off), Math.abs(b.off), Math.abs(a.off - b.off)) }
/** The smallest number of squads for which both sides cost very nearly the same, or null if nothing is much better than now. */
export function fairer(setup: Setup): number | null {
  if (setup.match !== 'time') return null
  const now = unfair(setup)
  if (now <= .12) return null
  const list = SQUADS.map(squads => ({ squads, value: unfair({ ...setup, squads }) })), good = list.find(o => o.value <= .1) ?? list.reduce((a, b) => b.value < a.value ? b : a)
  return good.value < now - .04 ? good.squads : null
}

// ---------------------------------------------------------------- where they meet
/** A stretch of road at least 70 metres away from both cores, how much of the way it lies along that road, and its lanes in the order in which
 * squads take them. The glacier has walls of ice far out on both sides, so hardly anybody falls. The bridge is the narrowest stretch near the middle
 * of any map that has the abyss on both sides, some fifteen metres from its middle. */
interface Ground { map: string; layout: number; road: number; mid: number; lanes: readonly number[] }
export const GROUNDS: Record<Place, Ground> = { road: { map: 'glacier', layout: 0, road: 0, mid: .5, lanes: [3, 4, 2, 5] }, bridge: { map: 'shards', layout: 19, road: 0, mid: .6, lanes: [1, 2, 0, 3] } }
/** At least so far apart, and a few metres more than anybody can shoot. */
const APART = 36, SPARE = 12, ROW = 9
/** Nobody waits longer than this for a decision, in seconds, and nobody waits this long for another blow. */
export const LIMIT = 90, QUIET = 12
/** Steps a side has to be gone before that counts, and steps the picture runs on after the end. */
const GONE = 15, AFTER = 75
const reachOf = (team: Team) => Math.max(...campOf(team).crew.troops.map(({ unit }) => ARMS[MAIN_ARM[unitIndex.get(unit)!][team.rank]].range))
/** The same for both trials, whoever takes part in them. */
const apart = ({ a, b, foe }: Setup) => Math.max(APART, Math.max(reachOf(a), reachOf(b), reachOf(foe)) + SPARE)

const drilled = (team: Team) => team.rank ? campOf(team).crew.troops.flatMap(({ unit }) => UNITS[unitIndex.get(unit)!].skill.kind === 'none' ? [] : [{ unit, rank: team.rank }]) : []
/** A trial as a plan: a calm sky, no crystals, nobody in the lead. */
export function planOfTrial(setup: Setup, who: Who): Plan {
  const { map, layout } = GROUNDS[setup.place], side = (team: Team) => ({ race: campOf(team).race.id, gold: 0, eco: 0, drills: drilled(team) })
  return { v: 1, purpose: 'drill', config: { map, layout, calm: true, sides: [side(setup[who]), side(setup.foe)] }, battleSeed: setup.seed, session: setup.seed, leads: [], aide: aideOf(setup.seed) }
}
/** Sets the squads of one side down in front of each other, everybody in the lane he will march in. */
function station(battle: Battle, setup: Setup, side: Side, team: Team, force: Force) {
  const { crowd, field, fight } = battle, { road, mid, lanes } = GROUNDS[setup.place], { troops } = campOf(team).crew, dir = side ? 1 : -1
  const [x0, y0] = field.at(mid - .05, 0, road), [x1, y1] = field.at(mid + .05, 0, road), metre = .1 / hyp(x1 - x0, y1 - y0), squads = Math.max(...force.troops.map(({ count }, k) => Math.ceil(count / troops[k].count - 1e-6)))
  for (let s = 0; s < squads; s++) {
    const lane = lanes[s % lanes.length], off = field.lanes[lane].off, start = apart(setup) / 2 + Math.floor(s / lanes.length) * ROW, list: number[] = []
    let n = 0
    for (const { type, count } of force.troops) for (let k = Math.round(count * s / squads); k < Math.round(count * (s + 1) / squads); k++, n++) {
      const wide = Math.max(1.35, RADIUS[type] * 2.3), at = field.at(mid + dir * (start + Math.floor(n / 4) * wide) * metre, off + (n % 4 - 1.5) * wide, road), x = at[0] + (battle.random() - .5) * .5, y = at[1] + (battle.random() - .5) * .5, free = !field.rock[Math.max(0, Math.min(H - 1, y | 0)) * W + Math.max(0, Math.min(W - 1, x | 0))]
      const [mx, my] = field.at(mid + dir * start * metre, off, road), i = crowd.spawn(type, side, free ? x : mx, free ? y : my, FRONT, -1, 0, 0, team.level - 1)
      if (i < 0) continue
      crowd.lane[i] = lane; battle.sides[side].stats.made++; list.push(i)
    }
    fight.form(list, ...field.at(mid + dir * start * metre, off, road))
    battle.witness?.group('task', side, list, -1, 'trial')
  }
}
const spotOf = (x: number, y: number) => Math.max(0, Math.min(H - 1, y | 0)) * W + Math.max(0, Math.min(W - 1, x | 0))
/** A squad only knows the way to the enemy's core, and in a battle that is right: somebody else will deal with whoever has slipped through. There is
 * nobody else on a training ground, so its middle is the end of the march. Every lane is there three times for that: on, back, and going nowhere. */
const BACK = 1, STAY = 2, HALT = 100
const grounds = new WeakMap<Field, Field>()
function closed(field: Field, mid: number): Field {
  let own = grounds.get(field)
  if (!own) {
    const { lanes } = field, n = lanes.length, still = new Float32Array(W * H * 2)
    grounds.set(field, own = {
      ...field, lanes: [...lanes, ...lanes, ...lanes.map(lane => ({ ...lane, road: lane.road + HALT }))],
      at: (way, off = 0, road = 0) => road < HALT ? field.at(way, off, road) : field.at(mid, off, road - HALT),
      lane: (side, k) => k < n * STAY ? field.lane(k < n ? side : 1 - side, k % n) : still,
    })
  }
  return own
}
/** Columns march faster the farther they are behind the line where the armies meet. Until somebody has seen an enemy that line stays in the middle,
 * so the enemy comes along in exactly the same way, whoever is waiting for him. */
const pin = (battle: Battle, at: number, on: boolean) => Object.defineProperty(battle, 'front', { configurable: true, enumerable: true, ...on ? { get: () => at, set: () => {} } : { value: at, writable: true } })

// ---------------------------------------------------------------- the books
/** What one kind of soldier has done: heads at the start and later, whoever is left, when the last one fell (-1: some are left), what it has taken from the enemy, and how often it has thrown one of them off his feet. */
export interface KindBook { type: number; start: number; born: number; left: number; lost: number; goneAt: number; took: number; felled: number; bled: number; thrown: number; /** Health these lost when they came down again. */ dashed: number }
/** What the special ability of a kind has done: how often it was used, health taken with it, and everything else that can be counted. */
export interface Trick {
  type: number; used: number; harm: number; felled: number; thrown: number; dashed: number
  /** Health given back, soldiers set back on their feet, hatched or split off, talked over, stopped in time and for how many seconds altogether, harm kept off by a dome of light, shots sent back. */
  mended: number; raised: number; born: number; turned: number; held: number; seconds: number; kept: number; back: number
}
export interface Books {
  /** Heads and strength at the start; whoever came later or got up again. */
  heads: number; strength: number; born: number
  /** Whoever still stands: heads, strength, and strength weighed by the health they have left. */
  left: number; rest: number; health: number
  lost: number; bled: number
  /** Everything its blows amounted to, and where that went: into the enemy's health, into shields in the hand, shields of light and domes, off
   * armour that this weapon is not made for, and onto somebody who was as good as down. The first is the sum of the others. */
  dealt: number; through: number; guard: number; halo: number; dome: number; armour: number; wasted: number
  /** Part of all that which is only there because the weapon suits the target. */
  keen: number
  /** Its own health that no enemy blow has taken: falls, rocks, the abyss, bombers that have gone off, hatchlings that have withered. */
  spent: number
  /** Its own soldiers who went over the edge and the strength that went with them, enemies it has thrown off their feet, and the health these lost when they came down, ran into a rock or into each other, or never came down again. That is no blow, so it is not a part of what was dealt. */
  brink: number; sunk: number; thrown: number; dashed: number
  /** When its first blow landed, -1 for never. */
  first: number
  kinds: KindBook[]; tricks: Trick[]
  /** What the gift of its race has done: extra volleys, bursting bodies, health out of beaten enemies. */
  gift: { harm: number; felled: number; mended: number }
}
/** Who has felled how many of whom, by kind; -1 is nobody: thrown over the edge by chance, used up, withered. */
export interface Kill { side: Side; by: number; foe: number; heads: number; strength: number }
export interface Outcome {
  /** Who still stood when nobody was left of the other side. Null when both were gone, when neither got at the other one any more, or when time was up. */
  winner: Side | null
  end: 'gone' | 'both' | 'apart' | 'time'
  seconds: number
  /** When somebody first had an enemy in his sights, -1 for never. */
  contact: number
  /** The own squads, then the enemy. */
  sides: readonly [Books, Books]
  kills: Kill[]
  /** Twice a second: the time and the strength of both sides. */
  curve: number[]
}
export const POINT = 3
const SKILLED = new Set<Weapon>([...SKILL_ARM.flat(), ...SPARK].filter(arm => arm >= 0).map(arm => ARMS[arm]))
/** Abilities that are part of every single shot, so all the harm of that kind is theirs. */
export const INBORN: ReadonlySet<string> = new Set(['salvo', 'pin', 'ricochet', 'snipe', 'siege', 'sunray', 'pierce', 'refract', 'scorch', 'bomb', 'cluster'])
/** Leaves something behind that goes on hurting: fire, venom, acid, a hole. */
const lasting = (type: number, rank: number) => { const { skill, arms } = UNITS[type], arm = ARMS[MAIN_ARM[type][rank]]; return !!arm.burn || !!arm.pool || arms.some(o => o.pool || o.burn) || ['trail', 'vortex', 'burst', 'sunray'].includes(skill.kind) || skill.kind === 'bomb' && rank > 1 }
const PLAIN = 0, TRICK = 1, GIFT = 2

const newBooks = (): Books => ({ heads: 0, strength: 0, born: 0, left: 0, rest: 0, health: 0, lost: 0, bled: 0, dealt: 0, through: 0, guard: 0, halo: 0, dome: 0, armour: 0, wasted: 0, keen: 0, spent: 0, brink: 0, sunk: 0, thrown: 0, dashed: 0, first: -1, kinds: [], tricks: [], gift: { harm: 0, felled: 0, mended: 0 } })
/** Listens to a trial and adds up. It never touches the battle. */
class Tally extends Witness {
  readonly books = [newBooks(), newBooks()] as const
  readonly kills: Kill[] = []
  /** Everybody comes before the first step; whoever comes later was born here. */
  begun = false; closed = false
  /** When the latest blow landed. */
  last = 0
  /** Health that has come onto the field, by whom it belongs to, and the shields of light as they were a moment ago. */
  private readonly health = [0, 0]
  private readonly halo = new Float32Array(CAPACITY)
  /** Everybody's health as far as blows, fire and medics explain it. Whatever else is missing was lost in a fall. */
  private readonly known = new Float32Array(CAPACITY)
  /** Whether the latest harm was a plain blow, a trick or the gift of a race. */
  private readonly way = new Uint8Array(CAPACITY)
  constructor(private readonly battle: Battle, private readonly ledger: Ledger, private readonly teams: readonly [Team, Team]) { super() }

  kind(side: number, type: number): KindBook { const { kinds } = this.books[side]; let book = kinds.find(o => o.type === type); if (!book) kinds.push(book = { type, start: 0, born: 0, left: 0, lost: 0, goneAt: -1, took: 0, felled: 0, bled: 0, thrown: 0, dashed: 0 }); return book }
  trick(side: number, type: number): Trick { const { tricks } = this.books[side]; let book = tricks.find(o => o.type === type); if (!book) tricks.push(book = { type, used: 0, harm: 0, felled: 0, thrown: 0, dashed: 0, mended: 0, raised: 0, born: 0, turned: 0, held: 0, seconds: 0, kept: 0, back: 0 }); return book }
  private home(i: number) { return this.battle.crowd.home[i] }

  override came(i: number) {
    const { crowd } = this.battle, side = this.home(i)
    if (this.closed || side > 1) return
    const own = this.books[side], book = this.kind(side, crowd.type[i])
    this.health[side] += crowd.hp[i]; this.halo[i] = crowd.halo[i]; this.known[i] = crowd.hp[i]; this.way[i] = PLAIN
    if (this.begun) { own.born++; book.born++ } else { own.heads++; own.strength += crowd.strength(i); book.start++ }
  }
  override group(how: Coming, side: number, list: readonly number[], from: number) { if (!this.closed && side < 2 && (how === 'brood' || how === 'split')) this.trick(side, this.battle.crowd.type[from]).born += list.length }
  /** Harm that has reached a body: what it had left of its health is taken, the rest was for nothing. */
  private take(side: Side, kind: number, way: number, flesh: number, had: number) {
    const own = this.books[side], through = Math.min(flesh, Math.max(0, had))
    own.through += through; own.wasted += flesh - through; own.dealt += flesh
    if (own.first < 0) own.first = this.battle.time
    this.last = this.battle.time
    if (kind >= 0) this.kind(side, kind).took += through
    if (way === GIFT) own.gift.harm += through; else if (way === TRICK && kind >= 0) this.trick(side, kind).harm += through
  }
  override hurt(j: number, by: number, side: number, weapon: Weapon | null, _met: number, flesh: number, halo: number, guard: number) {
    if (this.closed || side > 1) return
    const { crowd, cause } = this.battle, own = this.books[side], type = crowd.type[j], kind = this.ledger.kind[j]
    const way = this.way[j] = cause === VOLLEY || cause === FALLING ? GIFT : !weapon && by >= 0 || weapon && SKILLED.has(weapon) || cause === MIRRORED || cause === SPIKES || cause === BURSTING ? TRICK : PLAIN
    this.take(side as Side, kind, way, flesh, crowd.hp[j]); this.dash(j, Math.max(0, crowd.hp[j])); this.known[j] = Math.max(0, crowd.hp[j] - flesh)
    own.halo += halo; own.guard += guard; own.dealt += halo + guard
    this.halo[j] = crowd.halo[j]
    // What the weapon and the armour made of the blow before it landed.
    const met = flesh + halo + guard, fit = (weapon ? biteOf(weapon)[type] : 1) * (by >= 0 ? LEANS[STRIKES[crowd.type[by]] + STRUCK[type]] : 1)
    if (fit < 1 && fit > 0) { own.armour += met / fit - met; own.dealt += met / fit - met } else if (fit > 1) own.keen += met - met / fit
  }
  /** Nobody signs for burning ground, but only one kind in a squad leaves any behind. If it is none of the own ones it was somebody who has been talked over. */
  private burner(side: number, running = false): number {
    const kindOf = ({ crew: id, rank }: Team) => CAMPS.get(id)!.crew.troops.map(o => unitIndex.get(o.unit)!).find(type => running ? UNITS[type].skill.kind === 'ram' || UNITS[type].skill.kind === 'plough' : lasting(type, rank)) ?? -1, own = kindOf(this.teams[side])
    return own < 0 && this.books[side].tricks.some(o => o.turned) ? kindOf(this.teams[1 - side]) : own
  }
  override worn(j: number, side: number, amount: number) {
    if (this.closed || side > 1) return
    // An open wound makes it worse than what is told, so the health that is missing counts.
    const { crowd, cause } = this.battle, own = this.books[side], halo = Math.min(amount, Math.max(0, this.halo[j] - crowd.halo[j])), had = this.known[j], now = Math.max(0, crowd.hp[j]), flesh = Math.max(amount - halo, had - now)
    own.halo += halo; own.dealt += halo; this.halo[j] = crowd.halo[j]
    this.take(side as Side, this.burner(side, cause === CHARGING), TRICK, flesh, had); this.known[j] = now
  }
  override thrown(j: number) {
    const { crowd } = this.battle, side = crowd.bySide[j], kind = this.ledger.kind[j]
    // Blasts toss the fallen about as well; that costs nobody any time.
    if (this.closed || side > 1 || side === crowd.side[j] || crowd.alive[j] !== LIVING) return
    this.books[side].thrown++
    if (kind < 0) return
    this.kind(side, kind).thrown++
    if (this.way[j] === TRICK) this.trick(side, kind).thrown++
  }
  override brink(i: number) { const side = this.home(i); if (!this.closed && side < 2) { this.books[side].brink++; this.books[side].sunk += this.battle.crowd.strength(i) } }
  /** What somebody has left now is less than all blows explain: he has come down hard, or run into something, after an enemy had thrown him. */
  private dash(i: number, now: number) {
    const { crowd } = this.battle, by = crowd.bySide[i], lost = this.known[i] - now, kind = this.ledger.kind[i]
    this.known[i] = now
    if (lost < .01 || by > 1 || by === crowd.side[i]) return
    this.books[by].dashed += lost
    if (kind < 0) return
    this.kind(by, kind).dashed += lost
    if (this.way[i] === TRICK) this.trick(by, kind).dashed += lost
  }
  override fell(i: number) {
    const { crowd, time } = this.battle, side = this.home(i), by = crowd.bySide[i]
    if (this.closed || side > 1) return
    this.dash(i, 0)
    const own = this.books[side], type = crowd.type[i], strength = crowd.strength(i), book = this.kind(side, type), kind = by > 1 ? -1 : this.ledger.kind[i] >= 0 || this.ledger.who[i] ? this.ledger.kind[i] : this.burner(by)
    own.lost++; own.bled += strength; book.lost++
    if (book.start + book.born === book.lost) book.goneAt = time
    let kill = this.kills.find(o => o.by === kind && o.foe === type && o.side === 1 - side)
    if (!kill) this.kills.push(kill = { side: 1 - side as Side, by: kind, foe: type, heads: 0, strength: 0 })
    kill.heads++; kill.strength += strength
    if (by > 1) return
    if (kind >= 0) { const killer = this.kind(by, kind); killer.felled++; killer.bled += strength }
    if (this.way[i] === GIFT) this.books[by].gift.felled++; else if (this.way[i] === TRICK && kind >= 0) this.trick(by, kind).felled++
  }
  override mended(i: number, amount: number, how: Mending, by: number) {
    const { crowd } = this.battle, side = this.home(i)
    if (this.closed || side > 1) return
    this.health[side] += amount; this.known[i] += amount
    if (how === 'reap') this.books[crowd.side[i]].gift.mended += amount; else if (by >= 0) this.trick(crowd.side[by], crowd.type[by]).mended += amount
  }
  override revived(i: number, by: number) {
    const { crowd } = this.battle, side = this.home(i)
    if (this.closed || side > 1) return
    const book = this.kind(side, crowd.type[i])
    this.health[side] += crowd.hp[i]; this.known[i] = crowd.hp[i]; this.books[side].born++; book.born++; book.goneAt = -1
    this.trick(side, crowd.type[by]).raised++
  }
  override turned(_i: number, _from: Side, side: Side, by: number, back: boolean) { if (!this.closed && !back && by >= 0) this.trick(side, this.battle.crowd.type[by]).turned++ }
  override frozen(_j: number, by: number, seconds: number) { if (this.closed || by < 0) return; const { crowd } = this.battle; if (crowd.side[by] > 1) return; const book = this.trick(crowd.side[by], crowd.type[by]); book.held++; book.seconds += seconds }
  override skill(i: number) { const { crowd } = this.battle; if (!this.closed && crowd.side[i] < 2) this.trick(crowd.side[i], crowd.type[i]).used++ }
  override reflected(j: number) { const { crowd } = this.battle; if (!this.closed && crowd.side[j] < 2) this.trick(crowd.side[j], crowd.type[j]).back++ }
  override absorbed(dome: { side: number; body: number }, amount: number) {
    if (this.closed || dome.side > 1) return
    const foe = this.books[1 - dome.side]
    foe.dome += amount; foe.dealt += amount
    if (dome.body >= 0) this.trick(dome.side, this.battle.crowd.type[dome.body]).kept += amount
  }
  /** After a step: shields of light grow back by themselves, and whoever was in the air may have landed. */
  settle() { const { crowd } = this.battle; for (let i = 0; i < crowd.top; i++) { this.halo[i] = crowd.halo[i]; if (crowd.alive[i] === LIVING && crowd.home[i] < 2) this.dash(i, Math.max(0, crowd.hp[i])) } }
  /** The trial is over: whoever still stands is counted, and whatever health is missing without a blow. */
  close() {
    const { crowd } = this.battle, sums = [0, 0]
    this.closed = true
    for (let i = 0; i < crowd.top; i++) {
      const side = crowd.home[i]
      if (crowd.alive[i] !== LIVING || side > 1) continue
      const own = this.books[side], strength = crowd.strength(i)
      own.left++; own.rest += strength; own.health += strength * Math.max(0, crowd.hp[i]) / crowd.max[i]; this.kind(side, crowd.type[i]).left++; sums[side] += Math.max(0, crowd.hp[i])
    }
    for (const side of [0, 1] as const) this.books[side].spent = Math.max(0, this.health[side] - sums[side] - this.books[1 - side].through)
    for (const { kinds, tricks } of this.books) { kinds.sort((a, b) => a.type - b.type); tricks.sort((a, b) => a.type - b.type) }
    this.kills.sort((a, b) => a.side - b.side || b.strength - a.strength || a.by - b.by || a.foe - b.foe)
  }
}

// ---------------------------------------------------------------- one trial
export class Trial {
  readonly session: Session
  outcome: Outcome | null = null
  /** When somebody first had an enemy in his sights, -1 for not yet. */
  contact = -1
  private readonly tally: Tally
  private readonly curve: number[] = []
  /** Heads of both sides, whoever they are fighting for right now, their strength, and for how many steps a side has been gone. */
  private readonly heads = [0, 0]; private readonly power = [0, 0]
  private gone = 0; private goneAt = 0; private after = 0
  /** Who has crossed the middle, and for which side. */
  private readonly over = new Float64Array(CAPACITY)

  constructor(readonly setup: Setup, readonly who: Who) {
    const teams = [setup[who], setup.foe] as const, force = forces(setup), session = this.session = new Session(planOfTrial(setup, who), 'trial'), { battle } = session, { crowd } = battle
    this.tally = new Tally(battle, session.ledger, teams);
    (battle.witness as Relay).ears.push(this.tally)
    // Whoever guards a place stays out of it, and so do all guns.
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i]) crowd.remove(i)
    for (const s of battle.structs) s.gun = -1
    Object.defineProperty(battle, 'field', { value: closed(battle.field, GROUNDS[setup.place].mid) })
    // Whoever hunts the last ones down may come to a core, and a battle is over when one falls. So nobody strikes at a building here.
    Object.defineProperty(battle, 'nearestStruct', { value: () => undefined }); Object.defineProperty(battle, 'batter', { value: () => {} })
    // Eggs hatch far behind, at a core that is not a part of this.
    for (const own of battle.sides) own.gifted = own.race.gift.kind !== 'clutch'
    // The enemy first: the same dice put him on the same spots in both trials.
    station(battle, setup, 1, teams[1], force.foe); station(battle, setup, 0, teams[0], force[who])
    pin(battle, GROUNDS[setup.place].mid, true)
    this.tally.begun = true
    this.count(); this.sample()
  }
  get done() { return this.outcome !== null }
  /** How far along it is, from 0 to 1, as well as anybody can tell. It is 1 only when it is over, and that takes a moment longer than the last one to fall. */
  get share() { if (this.outcome) return 1; const { books } = this.tally; return Math.min(.99, Math.max(this.session.battle.time / LIMIT, 1 - Math.min(this.power[0] / books[0].strength, this.power[1] / books[1].strength))) }
  /** Strength of both sides right now, and at the start. */
  get standing(): readonly [own: number, foe: number, first: number, second: number] { const { books } = this.tally; return [this.power[0], this.power[1], books[0].strength, books[1].strength] }
  /** Heads of both sides right now. */
  get men(): readonly [own: number, foe: number] { return [this.heads[0], this.heads[1]] }

  /** One step. Says whether there will be another one: the picture runs on for a moment after the books are closed. */
  step(): boolean {
    const { session, tally } = this, { battle } = session
    session.step()
    this.herd()
    if (this.outcome) return ++this.after < AFTER
    tally.settle()
    this.count()
    if (battle.ticks % 15 === 0) this.sample()
    if (this.heads[0] && this.heads[1]) this.gone = 0; else if (!this.gone++) this.goneAt = battle.time
    if (this.gone >= GONE || battle.time >= LIMIT || battle.time - tally.last >= QUIET || session.over) this.close()
    return true
  }
  /** Whoever has crossed the middle and sees no enemy goes for the closest one his weapon can hit. If there is none he stays where he is. */
  private herd() {
    const { battle } = this.session, { crowd, field, fight } = battle, { x, y, hp } = crowd, { mid } = GROUNDS[this.setup.place], n = field.lanes.length / 3
    for (let i = 0; i < crowd.top; i++) {
      const side = crowd.side[i]
      if (crowd.alive[i] !== LIVING || side > 1 || crowd.act[i] !== STAND) continue
      const way = field.way[spotOf(x[i], y[i])], mine = crowd.gen[i] * 2 + side + 1
      if (side ? way <= mid : way >= mid) this.over[i] = mine
      if (this.over[i] !== mine) { crowd.lane[i] %= n; continue }
      if (crowd.mark[i] >= 0 || crowd.swing[i]) continue
      if (crowd.foe[i] >= 0) {
        // His squad would march on past an enemy who is behind it, so whoever has to turn round leaves the ranks.
        if ((crowd.lane[i] = this.toward(i, crowd.foe[i], n)) >= n) fight.leave(i)
        continue
      }
      const { prey, near = -9 } = ARMS[MAIN_ARM[crowd.type[i]][battle.drillOf(side, crowd.type[i])]]
      let foe = -1, least = Infinity
      for (let j = 0; j < crowd.top; j++) {
        if (crowd.alive[j] !== LIVING || crowd.side[j] !== 1 - side || hp[j] <= 0 || prey === (IS_AIR[crowd.type[j]] ? 'ground' : 'air') || crowd.act[j] === HELD || crowd.act[j] === DIG || crowd.z[j] < -.5 || crowd.unseen(j)) continue
        const d = hyp(x[j] - x[i], y[j] - y[i]) - RADIUS[crowd.type[j]]
        if (d >= near && d < least) { least = d; foe = j }
      }
      fight.leave(i)
      if (foe < 0) { crowd.lane[i] = crowd.lane[i] % n + n * STAY; continue }
      crowd.lane[i] = this.toward(i, foe, n); crowd.foe[i] = foe; crowd.foeGen[i] = crowd.gen[foe]
    }
  }
  /** Shield bearers do not run up to anybody, and nobody runs into a rock: both follow the lane that leads past an enemy, on or back, whichever way he is. */
  private toward(i: number, foe: number, n: number) {
    const { crowd: { x, y, side, lane }, field } = this.session.battle, at = spotOf(x[foe], y[foe]), gap = field.way[at] - field.way[spotOf(x[i], y[i])], road = field.road[at]
    let best = lane[i] % n, aside = Infinity
    for (let k = 0; k < n; k++) if (field.lanes[k].road === road && Math.abs(field.lanes[k].off - field.aside[at]) < aside) { aside = Math.abs(field.lanes[k].off - field.aside[at]); best = k }
    return best + (gap > 0 === !side[i] ? 0 : n * BACK)
  }
  private count() {
    const { heads, power, session: { battle } } = this, { crowd } = battle
    heads[0] = heads[1] = power[0] = power[1] = 0
    let seen = false
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.home[i] < 2) { heads[crowd.home[i]]++; power[crowd.home[i]] += crowd.strength(i); seen ||= crowd.foe[i] >= 0 }
    if (seen && this.contact < 0) { this.contact = battle.time; pin(battle, GROUNDS[this.setup.place].mid, false) }
  }
  private sample() { this.curve.push(round(this.session.battle.time), round(this.power[0]), round(this.power[1])) }
  private close() {
    const { heads, tally, session: { battle } } = this, end = heads[0] && heads[1] ? battle.time >= LIMIT ? 'time' : 'apart' : heads[0] || heads[1] ? 'gone' : 'both'
    tally.close()
    if (battle.ticks % 15) this.sample()
    this.outcome = { winner: end === 'gone' ? heads[0] ? 0 : 1 : null, end, seconds: round(end === 'time' ? battle.time : end === 'apart' ? tally.last : this.goneAt), contact: round(this.contact), sides: tally.books, kills: tally.kills, curve: this.curve }
  }
}
const round = (v: number) => Math.round(v * 100) / 100
/** From -1, when only the enemy is left and unhurt, to 1, when only the own squads are. */
export const margin = ({ sides: [own, foe] }: Outcome) => own.health / own.strength - foe.health / foe.strength
/** Works a trial out in one go. */
export function run(setup: Setup, who: Who): Outcome { const trial = new Trial(setup, who); while (!trial.done) trial.step(); return trial.outcome! }

// ---------------------------------------------------------------- bit by bit
/** One trial that has to be worked out. */
export interface Job { setup: Setup; who: Who }
/** Works out trials a few milliseconds at a time, so the page stays alive. Returns how to call it off. */
export function workOut(jobs: readonly Job[], tell: { progress?: (share: number) => void; each?: (outcome: Outcome, k: number) => void; done: (all: Outcome[]) => void; failed?: (error: unknown) => void }, slice = 6): () => void {
  // A timer would wait four milliseconds after every slice, nearly as long as the slice itself. A message waits for nothing but the page.
  const all: Outcome[] = [], { port1, port2 } = new MessageChannel()
  let trial: Trial | null = null, off = false
  const stop = () => { off = true; port1.close() }
  const turn = () => {
    if (off) return
    try {
      for (const until = performance.now() + slice; all.length < jobs.length;) {
        // Setting a trial up is a piece of work of its own.
        if (!trial) { const { setup, who } = jobs[all.length]; trial = new Trial(setup, who); break }
        trial.step()
        if (trial.outcome) { all.push(trial.outcome); trial = null; tell.each?.(all[all.length - 1], all.length - 1) }
        if (off) return
        if (performance.now() >= until) break
      }
    } catch (error) { stop(); if (tell.failed) tell.failed(error); else throw error; return }
    tell.progress?.((all.length + (trial?.share ?? 0)) / jobs.length)
    if (off) return
    if (all.length === jobs.length) { stop(); tell.done(all) } else port2.postMessage(0)
  }
  port1.onmessage = turn; port2.postMessage(0)
  return stop
}

// ---------------------------------------------------------------- several throws of the dice
export const THROWS = 8
/** The next seeds after the one that has been tried. */
export const seedsAfter = (seed: number) => Array.from({ length: THROWS }, (_, k) => (seed + k) % MOST_SEED + 1)
export const jobsOf = (setup: Setup, seeds: readonly number[] = [setup.seed]): Job[] => seeds.flatMap(seed => (['a', 'b'] as const).map(who => ({ setup: { ...setup, seed }, who })))
export interface Spread { won: number; lost: number; even: number; /** What was left each time, see `margin`, in the order of the seeds, then the least, the middle and the most of it. */ margins: number[]; least: number; middle: number; most: number }
export function spreadOf(list: readonly Outcome[]): Spread {
  const margins = list.map(margin), sorted = [...margins].sort((a, b) => a - b), n = sorted.length
  return { won: list.filter(o => o.winner === 0).length, lost: list.filter(o => o.winner === 1).length, even: list.filter(o => o.winner === null).length, margins, least: sorted[0], middle: n % 2 ? sorted[n >> 1] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2, most: sorted[n - 1] }
}

// ---------------------------------------------------------------- what made the difference
/** What becomes of a blow: what the weapon makes of the armour it meets (above 1 it suits, below 1 it glances off), the share of the rest that shields
 * and domes swallow, and the share of what is left that hits somebody who was as good as down. */
export interface Flow { /** Harm before all that. */ plain: number; fit: number; kept: number; spilt: number }
export function flowOf({ dealt, armour, keen, guard, halo, dome, wasted }: Books): Flow {
  const met = dealt - armour, plain = dealt - keen, shields = guard + halo + dome, body = met - shields
  return { plain, fit: plain > 0 ? met / plain : 1, kept: met > 0 ? Math.min(1, shields / met) : 0, spilt: body > 1e-6 ? Math.min(1, wasted / body) : 0 }
}
const sum = (books: Books, key: 'mended' | 'seconds' | 'turned' | 'kept') => books.tricks.reduce((all, trick) => all + trick[key], 0)
/** Health that has been given back, all kinds of help together. */
export const mendedOf = (books: Books) => sum(books, 'mended') + books.gift.mended
/** How long somebody who has been thrown stays out of the fight, in seconds. */
const FLOORED = 1.6
export type CauseKind = 'reach' | 'late' | 'safe' | 'fit' | 'kept' | 'spilt' | 'dashed' | 'armour' | 'cover' | 'mend' | 'fresh' | 'key' | 'edge' | 'turned' | 'held' | 'floored' | 'force' | 'size'
/** One thing that was different: for the squads that did better, for the others, and how much it weighs. A weight of .7 means twice as good. */
export interface Cause { kind: CauseKind; weight: number; best: number; other: number; /** The kind of enemy it is about, or -1. */ unit: number; /** The two shares are of what the armour has let through, and not of everything dealt. */ rest: boolean }
const mass = (type: number) => UNITS[type].power
/** Whether anybody of the first list has a weapon that can hit anybody of the second one. */
const touches = (own: readonly KindBook[], foe: readonly KindBook[], rank: number) => own.some(a => a.start && foe.some(b => b.start && [ARMS[MAIN_ARM[a.type][rank]], ...UNITS[a.type].arms.slice(1)].some(({ prey }) => prey !== (IS_AIR[b.type] ? 'ground' : 'air'))))
/** Everything in which two trials against the same enemy differ in favour of the better one, the weightiest first. All of it comes out of the books:
 * harm = plain harm x what the weapon makes of the armour x what shields leave of it x what is not wasted, and whatever falls add to it. */
export function causesOf(best: Outcome, other: Outcome, ranks: { best: number; other: number; foe: number }): Cause[] {
  const [own, foe] = best.sides, [own2, foe2] = other.sides, a = flowOf(own), b = flowOf(own2), c = flowOf(foe), d = flowOf(foe2), causes: Cause[] = []
  const add = (kind: CauseKind, weight: number, x: number, y: number, unit = -1, rest = false) => { if (Number.isFinite(weight) && weight > .02) causes.push({ kind, weight, best: x, other: y, unit, rest }) }
  // Something that is counted has to be more as well, not only more for its time, or the sentence about it would sound wrong.
  const count = (kind: CauseKind, weight: number, x: number, y: number) => { if (x > y) add(kind, weight, x, y) }
  // Shares are told like the bars on the page, of everything dealt. Where armour takes so much that this would say something else they are of what is left after it.
  const share = (kind: CauseKind, weight: number, x: number, y: number, wholeX: number, wholeY: number) => { const clear = (x < y ? wholeX < wholeY * .8 : wholeY < wholeX * .8) && Math.max(wholeX, wholeY) > Math.max(x, y) * .4; if (clear) add(kind, weight, wholeX, wholeY); else add(kind, weight, x, y, -1, true) }
  const swallowed = ({ guard, halo, dome, dealt }: Books) => dealt > 0 ? (guard + halo + dome) / dealt : 0, spilt = ({ wasted, dealt }: Books) => dealt > 0 ? wasted / dealt : 0
  // Whoever has never landed a blow need not be compared any further.
  if (own2.first < 0 && own.first >= 0) add(touches(own2.kinds, foe2.kinds, ranks.other) ? 'late' : 'reach', 9, 0, 0)
  if (foe.first < 0 && foe2.first >= 0) add('safe', 8, Number(touches(foe.kinds, own.kinds, ranks.foe)), 0)
  const left = (share: number) => Math.max(.05, 1 - share)
  // In the same time a dearer camp sends more. More soldiers hit harder and last longer, so this counts twice.
  add('size', 2 * Math.log(own.strength / own2.strength), own.strength, own2.strength)
  if (own.first >= 0 && own2.first >= 0) {
    add('fit', Math.log(a.fit / b.fit), a.fit, b.fit); share('kept', Math.log(left(a.kept) / left(b.kept)), a.kept, b.kept, swallowed(own), swallowed(own2)); share('spilt', Math.log(left(a.spilt) / left(b.spilt)), a.spilt, b.spilt, spilt(own), spilt(own2))
    // How hard somebody hits is as much a result as a reason: whoever is winning keeps on shooting. It counts for less.
    const x = a.plain / own.strength / best.seconds, y = b.plain / own2.strength / other.seconds
    add('force', Math.log(x / y) * .5, x, y)
  }
  // Part of all the health the enemy has lost.
  const falls = ({ dashed, through }: Books) => dashed > 0 ? dashed / (dashed + through) : 0
  add('dashed', Math.log(left(falls(own2)) / left(falls(own))), falls(own), falls(own2))
  // Whatever protects a squad explains something only if it would have been in trouble without: with a third of it down, say.
  const hurt = Math.max(.02, Math.min(1, 1 - own.health / own.strength)), saved = (weight: number) => weight * Math.min(1, hurt * Math.exp(weight) * 3)
  if (foe.first >= 0 && foe2.first >= 0) { add('armour', saved(Math.log(d.fit / c.fit)), c.fit, d.fit); share('cover', saved(Math.log(left(d.kept) / left(c.kept))), c.kept, d.kept, swallowed(foe), swallowed(foe2)) }
  const healed = (books: Books, by: Books) => by.through > 0 ? Math.min(.95, mendedOf(books) / by.through) : 0, h = healed(own, foe), k = healed(own2, foe2)
  add('mend', saved(Math.log(left(k) / left(h))), h, k)
  /** Everybody who has ever been there, by strength: a dozen larvae are not a dozen soldiers. */
  const whole = ({ kinds, strength }: Books) => strength + kinds.reduce((all, { type, born }) => all + born * mass(type), 0)
  count('fresh', Math.log(whole(own) / own.strength / (whole(own2) / own2.strength)), own.born, own2.born)
  // The backbone of the enemy is gone while others of his still stand: that is what somebody was sent for.
  for (const { type, start, goneAt } of foe.kinds) {
    const there = foe2.kinds.find(o => o.type === type)
    if (start && goneAt >= 0 && goneAt < best.seconds * .6 && start * mass(type) > foe.strength * .3 && there && foe.kinds.length > 1) add('key', Math.log((there.goneAt < 0 ? Math.max(other.seconds, goneAt) * 1.5 : there.goneAt) / Math.max(1, goneAt)) * .6, goneAt, there.goneAt, type)
  }
  count('edge', Math.log(left(foe2.sunk / whole(foe2)) / left(foe.sunk / whole(foe))), foe.brink, foe2.brink)
  const away = (books: Books, by: Books) => sum(books, 'turned') / by.heads
  count('turned', Math.log((1 + 2 * away(own, foe)) / (1 + 2 * away(own2, foe2))), sum(own, 'turned'), sum(own2, 'turned'))
  // Time the enemy could not use, as a share of all the time he had.
  const idle = (seconds: number, heads: number, all: number) => Math.min(.9, seconds / (heads * all) * 2)
  count('held', Math.log(left(idle(sum(own2, 'seconds'), foe2.heads, other.seconds)) / left(idle(sum(own, 'seconds'), foe.heads, best.seconds))), sum(own, 'seconds'), sum(own2, 'seconds'))
  count('floored', Math.log(left(idle(own2.thrown * FLOORED, foe2.heads, other.seconds)) / left(idle(own.thrown * FLOORED, foe.heads, best.seconds))), own.thrown, own2.thrown)
  return causes.sort((x, y) => y.weight - x.weight)
}
/** Below this two results are as good as the same. */
export const EVEN = .08
/** Which of two trials went better, or neither. */
export function better(a: Outcome, b: Outcome): Who | null { const gap = margin(b) - margin(a); return Math.abs(gap) < EVEN ? null : gap > 0 ? 'b' : 'a' }

// ---------------------------------------------------------------- what to try
export interface Preset { id: string; name: Text; ask: Text; /** What to watch out for. */ look: Text; setup: Omit<Setup, 'seed'> }
const team = (crew: string, rank = 0, level = 1): Team => ({ crew, level, rank })
const duel = (a: Team, b: Team, foe: Team, place: Place = 'road', squads = 3): Omit<Setup, 'seed'> => ({ a, b, foe, match: 'time', squads, place })
/** Questions the ground answers clearly. `tests/interstellar-defense-lab.test.ts` tries every one of them with several seeds. */
export const PRESETS: readonly Preset[] = [
  { id: 'wall', name: t('盾阵对狙击', 'Shields against snipers'), ask: t('狙击手躲在盾后面。对射，还是冲上去？', 'Snipers behind shields. Shoot back, or charge?'), look: t('看盾：枪盾队的子弹差不多一半打在敌人的盾上，破阵队跃过去直接砸人', 'Watch the shields: about half of the bullets end there, while the hammers leap across'), setup: duel(team('rifles'), team('hammers'), team('snipers')) },
  { id: 'sky', name: t('地面对空军', 'Ground against air'), ask: t('敌人全在天上，手里的兵够得着吗？', 'All enemies are in the air. Can your soldiers reach them?'), look: t('看刀螳：雨燕就在头顶，它一刀也砍不到', 'Watch the mantises: the swifts are right above them, and no blade reaches that far'), setup: duel(team('mantises'), team('stingers'), team('swifts')) },
  { id: 'tanks', name: t('小口径打坦克', 'Small arms against tanks'), ask: t('子弹打重甲，差多少？', 'How much is lost when bullets meet heavy armour?'), look: t('看时间：同样三辆战车，导弹几轮就解决，步枪打光了人也没打穿', 'Watch the clock: a few salvos finish the three tanks, and the rifles never get through'), setup: duel(team('rifles'), team('rockets'), team('tanks')) },
  { id: 'horde', name: t('导弹打虫潮', 'Missiles against a horde'), ask: t('又小又多的敌人，用重武器值不值？', 'Many small enemies. Are heavy weapons worth it?'), look: t('看伤害：导弹打在小虫身上只剩四成力，步枪子弹反而是四倍', 'Watch the damage: a missile keeps four tenths of its force against something this small, a bullet has four times as much'), setup: duel(team('rockets'), team('rifles'), team('poppers')) },
  { id: 'guns', name: t('重炮够不着天上', 'Heavy guns cannot look up'), ask: t('重炮躲在盾阵后面，谁去拆？', 'Heavy guns behind a wall of shields. Who takes them out?'), look: t('看重炮：对地面它一炮一片，雨燕飞到头顶它就没办法了', 'Watch the guns: a shell clears a patch of ground, but nothing they have reaches a swift'), setup: duel(team('rifles'), team('swifts'), team('guns')) },
  { id: 'drill', name: t('练没练过兵', 'Drilled or not'), ask: t('同一支队伍，练兵三级能差多少？', 'The same squad: what do three ranks of drill change?'), look: t('看盾卫：练过的盾撑得久得多，被围住时还会把虫子震开', 'Watch the shield bearers: drilled ones hold out much longer, and once crowded they throw everybody off'), setup: duel(team('rifles'), team('rifles', 3), team('stingers')) },
  { id: 'medics', name: t('带不带救护', 'With or without medics'), ask: t('少几条枪，换几个医疗机兵，划算吗？', 'A few rifles less, a few medics more. A good trade?'), look: t('看光束：连着谁，谁的生命就在往回涨', 'Watch the beams: whoever they touch is getting his health back'), setup: { ...duel(team('rifles'), team('medics'), team('stingers', 0, 2), 'road', 4), match: 'heads' } },
  { id: 'hooks', name: t('把飞的拽下来', 'Pull them out of the sky'), ask: t('近战兵也能对付空军吗？', 'Can melee troops deal with fliers?'), look: t('看飞爪：一爪一只，把毒蜂从天上拽下来。锯轮只能在下面打转', 'Watch the claws: every throw brings one wasp down. The saws can only circle underneath'), setup: duel(team('saws'), team('grapplers'), team('wasps')) },
  { id: 'bridge', name: t('扔下窄桥', 'Thrown off the bridge'), ask: t('桥两边就是深渊，谁最会利用？', 'The abyss on both sides. Who makes the most of it?'), look: t('看巨钳：一挥就把敌人扫飞，有几个直接掉下了深渊', 'Watch the claw: a swing sends enemies flying, and some go straight over the edge'), setup: duel(team('stases'), team('cranes'), team('shades', 0, 2), 'bridge') },
  { id: 'honest', name: t('单挑会骗人', 'A duel can mislead'), ask: t('大战里最克彗星骑手的是光轮队，单挑怎么反而输了？', 'In whole battles nobody beats comet riders like the discus throwers. Why do they lose here?'), look: t('看谁在挨打：光轮手前面没有盾。大战里，前面有别的队伍挡着', 'Watch who gets hit: nobody holds a shield in front of the discus throwers. In a battle other squads stand there'), setup: duel(team('discs'), team('archers'), team('comets')) },
]
export const presetOf = (id: string) => PRESETS.find(o => o.id === id)

// ---------------------------------------------------------------- the address
const written = ({ crew, level, rank }: Team) => crew + (level > 1 || rank ? '-' + level : '') + (rank ? '-' + rank : '')
/** What is being looked at: the setup, the trials as they go on, or what has come out of them. */
export type Stage = 'set' | 'look' | 'sum'
/** A setup as a piece of an address: `rifles.hammers-2.snipers-1-3.t3.road.1037` is squad, level of its camp and rank of drill, three times, then how they are matched, the place and the seed.
 * What is being looked at comes last, unless it is the setup itself. */
export const codeOf = ({ a, b, foe, match, squads, place, seed }: Setup, stage: Stage = 'set') => [written(a), written(b), written(foe), (match === 'time' ? 't' : 'h') + squads, place, seed, ...stage === 'set' ? [] : [stage]].join('.')
/** Only a whole setup can be looked at any further. */
export const stageOf = (id: string | undefined): Stage => { const parts = (id ?? '').split('.'); return parts.length === 7 && (parts[6] === 'look' || parts[6] === 'sum') ? parts[6] : 'set' }
const among = (list: readonly number[], text: string | undefined, usual: number) => { const n = Number(text); return text !== undefined && /^\d$/.test(text) && list.includes(n) ? n : usual }
function readTeam(text: string | undefined): Team | null { const [crew, level, rank] = (text ?? '').split('-'); return CAMPS.has(crew) ? { crew, level: among(LEVELS, level, 1), rank: among(DRILLS, rank, 0) } : null }
/** Reads an address. Whatever makes no sense in it is replaced by something that does; without any the first question on the list is asked.
 * Two parts are `<own unit>.<enemy unit>`: the squads those two come with, and beside the own one the squad the measured table recommends. */
export function setupOf(id: string | undefined, seed: number): Setup {
  const parts = (id ?? '').slice(0, 200).split('.'), usual = PRESETS[0].setup, asked = presetOf(parts[0])
  if (parts.length === 1 && asked) return { ...asked.setup, seed }
  const crew = (text: string | undefined) => readTeam(text) ?? (() => { const camp = crewWith(text ?? ''); return camp ? team(camp.crew.id) : null })()
  if (parts.length < 3) {
    const own = crew(parts[0]), other = crew(parts[1])
    if (!own && !other) return { ...usual, seed }
    const foe = other ?? usual.foe, a = own ?? team(ranking('human', foe)[0].camp.crew.id)
    return { ...usual, a, b: team(rivalOf(a.crew, foe)), foe, seed }
  }
  const foe = crew(parts[2]) ?? usual.foe, a = crew(parts[0]) ?? usual.a, two = crew(parts[1]), b = two && campOf(two).race === campOf(a).race ? two : team(rivalOf(a.crew, foe))
  const [, how = 't', many] = /^([th])(\d)$/.exec(parts[3] ?? '') ?? [], n = Number(parts[5])
  return { a, b, foe, match: how === 'h' ? 'heads' : 'time', squads: among(SQUADS, many, usual.squads), place: PLACES.find(o => o === parts[4]) ?? 'road', seed: /^\d{1,9}$/.test(parts[5] ?? '') && n >= 1 && n <= MOST_SEED ? n : seed }
}
