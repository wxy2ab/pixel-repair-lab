// Attacks that nobody leads: they come through the gate on the other side at a set time, with a set budget, and are announced before
// they come. The missions and the endless watch use the same ones.
import { squadPower, unitById, unitIndex, UNITS } from '../content'
import { FRONT, LIVING, PLUNGE, RAID, SIDE_CAP } from '../crowd'
import type { Battle } from '../engine'
import { H, W } from '../maps'
import type { Squad, Text } from '../types'
import { hyp } from '../vec'

export interface Wave {
  /** Seconds into the battle at which it steps through the gate. */
  at: number
  troops: readonly Squad[]
  /** Gear of the troops, 0 to 3. */
  rank?: number
  /** Along which road and how far to its side, as a share of its width from -1 to 1. Left out it spreads over all of them. */
  road?: number; aside?: number
  /** Where it comes from instead of the gate, as a share of the way to it from the own core. */
  from?: number
  /** The place it is after, by its number, instead of the core: it sets out from where the expeditions of its side always gather. */
  site?: number
  /** Where a party that is after a place sets out instead of there, in metres. */
  start?: readonly [x: number, y: number]
  name?: Text
}
/** What a wave counts, in riflemen. */
export const powerOf = (wave: Wave) => squadPower({ id: '', name: wave.name ?? { zh: '', en: '' }, troops: wave.troops } as Parameters<typeof squadPower>[0])

/** Sends the waves of a list one after the other. Holds nothing but where it stands, so it can be stored. */
export class Waves {
  next = 0
  /** Everybody it has sent so far, for good (`crowd.idOf`), by wave. */
  sent: number[][] = []
  constructor(private readonly battle: Battle, public list: readonly Wave[]) {}
  get coming(): Wave | undefined { return this.list[this.next] }
  /** Sends whatever is due. Returns the number of the wave that has just come, or -1. */
  step(): number {
    const wave = this.list[this.next]
    if (!wave || this.battle.time < wave.at) return -1
    this.sent.push(this.release(wave))
    return this.next++
  }
  /** Sets a wave down at the gate and lets it march. */
  release(wave: Wave): number[] {
    if (wave.site !== undefined) return this.raid(wave, wave.site)
    const { battle } = this, { crowd, field, random } = battle, roads = field.half.map((_, k) => k), list: number[] = []
    let n = 0
    for (const { unit, count } of wave.troops) {
      const type = unitIndex.get(unit)
      if (type === undefined) throw Error('Unknown unit in a wave: ' + unit)
      for (let k = 0; k < count && battle.sides[1].count < SIDE_CAP; k++, n++) {
        const road = wave.road ?? roads[n % roads.length], half = field.half[road] - 2, aside = (wave.aside ?? (random() * 2 - 1) * .8) * half + (random() - .5) * 3, [x, y] = field.at(Math.min(.97, (wave.from ?? .93) + random() * .03), Math.max(-half, Math.min(half, aside)), road), free = !field.rock[Math.max(0, Math.min(H - 1, y | 0)) * W + Math.max(0, Math.min(W - 1, x | 0))]
        const [cx, cy] = free ? [x, y] : field.at(.93, 0, road), i = crowd.spawn(type, 1, cx, cy, FRONT, -1, 0, 0, wave.rank ?? 0)
        if (i < 0) continue
        list.push(i); battle.sides[1].stats.made++
      }
    }
    const { core } = battle.sides[1]
    battle.fight.form(list, core.x, core.y)
    battle.witness?.group('task', 1, list, -1, 'wave')
    return list.map(i => crowd.idOf(i))
  }
  /** The same for whoever is after a place. */
  private raid({ troops, rank = 0, start }: Wave, site: number): number[] {
    const { crowd, field, sides: [, { count, stats }], witness } = this.battle, [x, y] = start ?? field.rallyAt(1, site), list: number[] = []
    for (const { unit, count: heads } of troops) for (let k = 0; k < heads && count + list.length < SIDE_CAP; k++) {
      const a = list.length * 2.399, d = 1.1 * Math.sqrt(list.length), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, free = !field.rock[(py | 0) * W + (px | 0)], i = crowd.spawn(unit, 1, free ? px : x, free ? py : y, RAID, site, 0, 0, rank)
      if (i < 0) break
      list.push(i); stats.made++
    }
    witness?.group('task', 1, list, -1, 'raid')
    return list.map(i => crowd.idOf(i))
  }
  /** Sends whoever is left of a wave that is after a place to another one, or without one to the front. */
  turn(wave: number, site = -1) { const { crowd } = this.battle, own = new Set(this.sent[wave]); for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1 && crowd.duty[i] === RAID && own.has(crowd.idOf(i))) if (site < 0) crowd.toFront(i); else crowd.post[i] = site }
  /** How many of a wave are still on their feet. */
  left(wave: number) { const { crowd } = this.battle, own = new Set(this.sent[wave]); let n = 0; if (own.size) for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === 1 && crowd.side[i] === 1 && own.has(crowd.idOf(i))) n++; return n }
}
/** A squad that turns up right on the field instead of marching in: out of a drop pod, a hole in the ground or a bridge of light. */
export interface Drop { at: number; x: number; y: number; troops: readonly Squad[] }
/** Sends the squads of a list one after the other, each of them announced some seconds ahead. `id` is the tactic it looks like. */
export class Drops {
  /** How many have been announced, and how many are on their way down. */
  told = 0; down = 0
  constructor(private readonly battle: Battle, public list: readonly Drop[], private readonly id: string, private readonly ahead = 8) {}
  /** Returns the number of the one that has just been announced, or -1. */
  step(): number {
    const { battle, list } = this
    for (; this.down < this.told && battle.time >= list[this.down].at - .9; this.down++) { const { at, x, y, troops } = list[this.down]; battle.falling.push({ at, x, y, r: 4, damage: 0, raze: 0, push: 8, side: 1, id: this.id, troops }) }
    return this.told < list.length && battle.time >= list[this.told].at - this.ahead ? this.told++ : -1
  }
  /** Those that have been announced and have not turned up yet, with their numbers. */
  get coming() { const { told, battle: { time } } = this; return this.list.flatMap((drop, k) => k < told && drop.at > time ? [{ ...drop, k }] : []) }
}
/** So many of each to make up a budget: shares by unit, rounded to whole heads, at least one of each. */
export const budget = (power: number, shares: Readonly<Record<string, number>>): Squad[] => { const all = Object.values(shares).reduce((a, b) => a + b, 0); return Object.entries(shares).map(([unit, share]) => ({ unit, count: Math.max(1, Math.round(power * share / all / unitById.get(unit)!.power)) })) }
export const isUnit = (id: string) => UNITS.some(u => u.id === id)

/** The cell of the map somebody is on. Whoever has been thrown over the rim of the map is beside it for as long as he falls: he gets the cell next to him. */
export const cellOf = ({ crowd }: Battle, i: number) => Math.max(0, Math.min(H - 1, crowd.y[i] | 0)) * W + Math.max(0, Math.min(W - 1, crowd.x[i] | 0))
/** How far along which of the roads somebody is, or nothing: he may be after a place beside them, or falling into space. */
export const onRoad = (battle: Battle, i: number): { way: number; road: number } | null => {
  const { crowd, field } = battle, c = cellOf(battle, i), way = field.way[c], road = field.road[c]
  if (way < 0 || road === 255 || crowd.act[i] === PLUNGE) return null
  const [x, y] = field.at(way, 0, road)
  return hyp(crowd.x[i] - x, crowd.y[i] - y) < field.half[road] + 3 ? { way, road } : null
}
/** The army stands with its back to whatever a task is about. When that calls for help, the men of the line who stand closest turn round for whoever has
 * got behind it, and once nobody is left there they walk up to it again. */
export class Rearguard {
  /** They make up `chase` of the strength behind the line, and `rear` is how far along the way that begins. */
  constructor(private readonly battle: Battle, private readonly chase = .6, private readonly rear = battle.config.line! - .08) {}
  /** `calls` tells how much more strength is expected behind the line of a road than there is by now, or nothing as long as nobody needs help there. */
  step(calls: (road: number) => number | null) { if (this.battle.ticks % 15 === 0) for (const road of [0, 1]) this.turn(road, calls(road)) }
  private turn(road: number, more: number | null) {
    const { battle, battle: { crowd, fight }, chase, rear } = this, idle: { i: number; way: number }[] = [], gone: number[] = []
    let foes = 0, sent = 0
    for (let i = 0; i < crowd.top; i++) {
      if (crowd.alive[i] !== LIVING || crowd.duty[i] !== FRONT || crowd.side[i] > 1) continue
      const at = onRoad(battle, i), { power } = UNITS[crowd.type[i]]
      if (at?.road !== road) continue
      if (crowd.side[i]) { if (at.way < rear) foes += power } else if (fight.homeward[i]) { sent += power; gone.push(i) } else if (at.way >= rear && !crowd.aiming[i]) idle.push({ i, way: at.way })
    }
    if (!foes && !more) for (const i of gone) fight.homeward[i] = 0
    else if (more !== null) for (const { i } of idle.sort((a, b) => a.way - b.way || a.i - b.i)) { if (sent >= (foes + more) * chase) break; fight.recall(i); sent += UNITS[crowd.type[i]].power }
  }
}
