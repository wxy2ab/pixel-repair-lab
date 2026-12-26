// What the tasks from 56 on are made of. A mission sets its stage before the first step, listens to the facts of the battle, and decides
// once a step, always in the same order: first the own core, then whatever had to be protected, then the goal, and at last the clock.
// So whoever reaches the goal in the very last step has made it, and whoever loses the core in the same step has not.
import type { Battle, Outcome, Struct } from '../engine'
import type { Escort } from '../escorts'
import type { Ledger } from '../ledger'
import { H, W } from '../maps'
import type { Lead } from '../plan'
import type { Radio } from '../radio'
import type { ThingId } from '../things'
import type { BattleConfig, RaceId, Side, Text } from '../types'
import { Witness } from '../witness'

export type MissionState = 'running' | 'achieved' | 'failed'
/** One line of the list on the screen: what there is to do, how much of it is done, and how long there is time. */
export interface Goal {
  text: Text
  /** What it is called when somebody speaks of it afterwards, where the text says what is going on just now. */
  name?: Text
  state: 'open' | 'done' | 'lost' | 'paused'
  /** Counted things, or a share from 0 to 1 that fills a bar. */
  done?: number; of?: number; share?: number
  /** Seconds left for it. */
  left?: number
  /** The spot on the field it is about, by its key. */
  spot?: string
  /** Something to hold on to: as long as it is open nothing is wrong with it, so nobody is told later that he has missed it. */
  keep?: true
  /** Belongs to the third star. */
  extra?: true
  /** Has to be done within the next few seconds, so it stands in front even while the list is folded. */
  now?: true
}
/** Something the task is about, on the field and on the small map. */
export interface Spot {
  key: string; x: number; y: number; r: number
  /** What stands there, if it is neither a building nor a body: scenery without any rules. `turn` in radians. */
  look?: ThingId; turn?: number
  /** Its sign, where several of the same kind differ only in that: `circle`, `triangle`, `square`. */
  glyph?: string
  /** Which one of its kind it is, from 1 on: echo towers and harbour lights are round, three- or four-cornered, seals belong to one of the five, landing places are moss, a burrow, flares or a ring of light. Counted along the list if left out. */
  form?: number
  /** Drawn as a line of `r` metres to either side instead of a ring: the direction in which it is crossed, in radians. */
  line?: number
  /** What it looks like on the map: something to protect, to destroy, to take, to reach, or a danger. */
  kind: 'guard' | 'target' | 'take' | 'way' | 'danger' | 'lamp'
  name: Text
  /** What there is to say about it right now. */
  note?: Text
  state?: 'idle' | 'active' | 'done' | 'lost'
  /** Strength or progress, from 0 to 1. */
  share?: number
  /** How far the work there has got, from 0 to 1, where `share` tells the strength of the building: the three stages of a workbench, a third each. */
  work?: number
  /** The resource place it hangs on, by its number: whoever wants to do something about it has to send troops there. */
  site?: number
  /** The building or the body it is, for whoever draws it or looks it up. */
  struct?: number; body?: number
  /** It flies with a ring of so many white lamps around it, so that it can be told from others of its kind. */
  lamps?: number
  /** What a click on it does, if the task takes orders there. */
  act?: { act: string; a?: number; b?: number; name: Text; ready: boolean }
}
/** An order the task takes at this moment, with a button of its own. */
export interface Choice { act: string; a?: number; b?: number; name: Text; tip: Text; ready: boolean; /** What is going on or holds right now. */ chosen?: boolean; /** What an order left over from before is about. It is written above its row. */ about?: Text; /** It has been carried out for good, and nothing more is to be done about it. */ done?: boolean; /** What it looks like: lets a player follow the shapes when he plays without sound. */ glyph?: string; /** For something an earlier part of the task has left over: it gets a row of its own, so that the others stay where they are. */ late?: boolean }
/** What a mission gets to work with. */
export interface Run { readonly battle: Battle; readonly ledger: Ledger; readonly radio: Radio }

export abstract class Mission extends Witness {
  state: MissionState = 'running'
  /** A word for the reason it ended, to be looked up in `ends` of its definition and in the script. */
  why = ''
  /** Whether the condition for the third star still holds, or has been met. */
  third = false
  protected readonly battle: Battle
  constructor(protected readonly run: Run) { super(); this.battle = run.battle }

  /** Sets the stage, before the first step. Not called when a stored battle is taken up again. */
  open() {}
  /** Before a step: whoever comes with a wave, or whatever moves. */
  before() {}
  /** After a step: judges what has happened. Calls `win` or `fail`. */
  protected abstract judge(): void
  /** An order of the player that only this task knows. */
  act(_act: string, _a?: number, _b?: number): Outcome { return 'unknown' }
  /** What stands on the list on the screen, the most important thing first. */
  abstract goals(): Goal[]
  spots(): Spot[] { return [] }
  choices(): Choice[] { return [] }

  step() {
    if (this.state !== 'running') return
    // The core first: whoever loses it in the same step in which he reaches the goal has lost.
    if (this.battle.winner === 1) { this.state = 'failed'; this.why ||= this.run.ledger.ending === 'burnt' ? 'burnt' : 'core'; return }
    this.judge()
  }
  protected win(why = 'done') { if (this.state === 'running') { this.state = 'achieved'; this.why = why; this.battle.decide(0) } }
  protected fail(why: string) { if (this.state === 'running') { this.state = 'failed'; this.why = why; this.battle.decide(1) } }
  /** Something of the task that belongs on the time line, and that somebody may have something to say about. */
  protected tell(id: string, n = 1, side: Side = 0) { this.run.ledger.mark('task', side, { id, n }); this.run.radio.tell(id, n) }

  // ---- handy things ---------------------------------------------------------------------------
  protected struct(id: number): Struct | undefined { return this.battle.structById(id) }
  protected health(id: number) { const s = this.battle.structById(id); return s ? Math.max(0, s.hp / s.max) : 0 }
  /** Seconds left until a moment of the battle. */
  protected until(seconds: number) { return Math.max(0, seconds - this.battle.time) }
  protected spotOf(escort: Escort): [number, number] { const { crowd } = this.battle; return [crowd.x[escort.i], crowd.y[escort.i]] }
  /** A free spot for something with a radius at the rim of a place: beside it as seen from the road, where neither its turrets nor rocks stand. */
  protected beside(site: number, r: number, far = 6.4): [number, number] {
    const { field } = this.battle, { x, y } = field.spots[site], c = (y | 0) * W + (x | 0), [rx, ry] = field.at(field.way[c], 0, field.road[c]), to = Math.atan2(ry - y, rx - x)
    const spots = [1.5, -1.5, Math.PI].map((turn): [number, number] => [x + Math.cos(to + turn) * far, y + Math.sin(to + turn) * far])
    const free = ([px, py]: [number, number]) => { for (let cy = Math.floor(py - r); cy <= py + r; cy++) for (let cx = Math.floor(px - r); cx <= px + r; cx++) if (cx < 1 || cy < 1 || cx >= W - 1 || cy >= H - 1 || field.rock[cy * W + cx]) return false; return true }
    return spots.find(free) ?? spots[2]
  }
  /** How many of a side stand within a circle on the ground. */
  protected within(side: Side, x: number, y: number, r: number) {
    const { crowd } = this.battle
    let n = 0
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === 1 && crowd.side[i] === side && (crowd.x[i] - x) ** 2 + (crowd.y[i] - y) ** 2 < r * r) n++
    return n
  }
}

export interface MissionDef {
  n: number
  kind: 'side' | 'trial' | 'finale'
  race: RaceId
  /** Who comes, for the star map and the cards. */
  foe: RaceId
  name: Text
  /** One or two sentences for the star map: where, and what for. */
  story: Text
  /** What has to be done, what loses it, and what the third star asks for, each in one sentence. */
  goal: Text; rule: Text; third: Text
  /** When it is over at the latest, in seconds. */
  limit: number
  config: BattleConfig
  /** What the dice start from; the number of the attempt is added as in all other levels. */
  seed: number
  /** Generals of the other side, if any: waves need none. */
  leads: readonly Omit<Lead, 'seed'>[]
  make: (run: Run) => Mission
  /** Reasons for the end, for the result card, by the word a mission gives. */
  ends: Readonly<Record<string, Text>>
}
