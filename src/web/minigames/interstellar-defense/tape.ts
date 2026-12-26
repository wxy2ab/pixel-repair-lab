// A battle on tape: how it began, every order with its step, and now and then a snapshot, so that nobody has to watch it from the start.
// Played back it is fought once more. A seal every ten seconds shows that it is still the very same battle.
import type { Given } from './orders'
import type { Plan } from './plan'
import { Session, type End } from './session'
import { capture, restore, seal, type Snapshot } from './snapshot'

const BEAT = 300
export interface Tape {
  v: 1
  id: string; plan: Plan
  /** Whoever goes on from a snapshot has orders on his list that were given before it. */
  given: Given[]
  /** How long it is, in steps. */
  ticks: number
  end: End | null
  /** A word for the state of the battle every ten seconds. */
  seals: string[]
  /** Snapshots, in order. */
  keys: Snapshot[]
  /** When it was fought, in milliseconds. */
  at: number
}
/** Seconds between two snapshots: whoever jumps to a moment waits for no more than so much battle. */
const EVERY = 30

/** Runs along with a battle. The seals and the snapshots go into the tape, not into the battle. */
export class Recorder {
  readonly keys: Snapshot[] = []
  readonly seals: string[] = []
  constructor(readonly session: Session, tape?: Pick<Tape, 'keys' | 'seals'>) {
    const { ticks } = session.battle
    // Whoever goes on after a break goes on with the old tape, up to where he left off.
    if (tape) { this.keys.push(...tape.keys.filter(key => key.t <= ticks)); this.seals.push(...tape.seals.slice(0, Math.floor(ticks / BEAT))) }
    if (!this.keys.length) this.keys.push(capture(session))
  }
  /** After every step of the battle. */
  step() {
    const { ticks } = this.session.battle
    if (ticks % BEAT === 0) this.seals[ticks / BEAT - 1] = seal(this.session)
    if (ticks % (EVERY * 30) === 0 && !this.session.over) this.keys.push(capture(this.session))
  }
  tape(at = Date.now()): Tape { const { id, plan, given, battle } = this.session; return { v: 1, id, plan, given: [...given], ticks: battle.ticks, end: this.session.end(), seals: [...this.seals], keys: [...this.keys], at } }
}

export class Player {
  session: Session
  /** Whether everything has gone as it did then, as far as it has been played. */
  true = true
  /** The next order on the list. */
  private next = 0
  constructor(readonly tape: Tape) { this.session = this.open(0) }
  /** Goes to the last snapshot before a step. The rest of the way has to be played. */
  private open(tick: number) {
    const key = this.tape.keys.findLast(key => key.t <= tick)
    this.session = key ? restore(key) : new Session(this.tape.plan, this.tape.id)
    // Orders are kept in the order in which they were given; those of the snapshot's own step may have come before or after it.
    this.next = this.session.given.length
    return this.session
  }
  get over() { return this.session.battle.ticks >= this.tape.ticks || this.session.over }
  /** Begins at a step, or as close before it as there is a snapshot; `step` until `there`. */
  seek(tick: number) {
    const { ticks } = this.session.battle, close = this.tape.keys.findLast(key => key.t <= tick)?.t ?? 0
    if (tick < ticks || close > ticks) this.open(tick)
    this.true = true
  }
  /** Gives all orders that are due by now. */
  private obey() { const { tape: { given }, session } = this; for (; this.next < given.length && given[this.next].t <= session.battle.ticks; this.next++) { const { by, o } = given[this.next]; session.give(o, by) } }
  step() {
    const { tape, session } = this, { battle } = session
    if (this.over) return
    this.obey()
    session.step()
    // The last order of a battle may have ended it: whoever hands over a watch does so between two steps.
    if (battle.ticks >= tape.ticks) this.obey()
    if (battle.ticks % BEAT === 0 && tape.seals[battle.ticks / BEAT - 1] !== undefined && tape.seals[battle.ticks / BEAT - 1] !== seal(session)) this.true = false
  }
}
