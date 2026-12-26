// Shows a battle from its tape, from any step on. The way to that step is fought once more in slices, with nobody looking, so that the
// page never stands still. It works on a copy of the tape: whatever is looked at, the tape stays as it is, and nothing is counted.
import type { Session } from './session'
import { capture } from './snapshot'
import { Player, type Tape } from './tape'

/** Steps between two snapshots of its own, and how many of them it keeps. They are taken where a seal has just been compared, so they are as good as those of the tape. */
const BEAT = 300, MOST = 32
export class Projector {
  readonly tape: Tape
  private readonly player: Player
  private own: number[] = []
  /** The step it is on its way to, or -1. */
  goal = -1
  /** The step at which it was found out that this is no longer the battle on the tape, or -1. */
  broken = -1
  constructor(tape: Tape) { this.tape = { ...tape, keys: [...tape.keys] }; this.player = new Player(this.tape) }
  /** Another one after a jump back, or far ahead. */
  get session(): Session { return this.player.session }
  get tick() { return this.session.battle.ticks }
  get over() { return this.player.over }
  /** Goes to a step, or as close before it as there is a snapshot; `wind` until it is there. */
  jump(tick: number): Session {
    // A battle that has gone astray is never gone on with.
    if (this.broken >= 0) this.player.seek(0)
    this.goal = Math.max(0, Math.min(this.tape.ticks, Math.round(tick))); this.broken = -1
    this.player.seek(this.goal)
    return this.session
  }
  /** One step on. Returns whether there will be another one. */
  step(): boolean {
    const { player } = this
    if (this.over || this.broken >= 0) return false
    player.step()
    const { battle } = player.session
    if (!player.true || this.over && !this.ended()) this.broken = battle.ticks
    else if (battle.ticks % BEAT === 0 && !this.over) this.remember(battle.ticks)
    return this.broken < 0 && !this.over
  }
  /** Plays on towards the goal for so many milliseconds. Returns whether it has arrived, or cannot get any further. */
  wind(ms: number, each?: () => void): boolean {
    for (const until = performance.now() + ms; this.tick < this.goal && this.broken < 0 && !this.over;) { this.step(); each?.(); if (performance.now() > until) return false }
    this.goal = -1
    return true
  }
  /** Whether it has come to the same end. */
  private ended(): boolean {
    const { tape: { end, ticks }, session } = this, now = session.end()
    return this.tick === ticks && (end && now ? end.won === now.won && end.why === now.why && end.stars === now.stars : !end === !now)
  }
  private remember(tick: number) {
    const { keys } = this.tape, at = keys.findIndex(key => key.t >= tick)
    if (keys[at]?.t === tick) return
    keys.splice(at < 0 ? keys.length : at, 0, capture(this.session)); this.own.push(tick)
    if (this.own.length <= MOST) return
    // Every other one goes: then a jump takes a little longer, wherever it leads.
    const gone = new Set(this.own.sort((a, b) => a - b).filter((_, k) => k % 2))
    this.own = this.own.filter(t => !gone.has(t)); keys.splice(0, keys.length, ...keys.filter(key => !gone.has(key.t)))
  }
}
