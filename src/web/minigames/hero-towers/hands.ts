/** Counts the commands a player gives while a battle runs. Time in the menus does not count against anyone. */
export class Hands {
  /** Seconds of battle so far. */
  clock = 0
  total = 0
  /** Most commands ever given within one minute. */
  best = 0
  private given: number[] = []
  tap() {
    this.total++
    this.given.push(this.clock)
    this.best = Math.max(this.best, this.apm())
  }
  /** Commands in the last minute. */
  apm() {
    while (this.given.length && this.given[0] <= this.clock - 60) this.given.shift()
    return this.given.length
  }
  average() { return this.clock < 1 ? 0 : Math.round(this.total / this.clock * 60) }
}
