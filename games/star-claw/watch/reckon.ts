// Fights a match without a picture, a few milliseconds at a time, so the page stays as quick as ever.
import { Fight, scoreOf, type Bout, type Score } from './bout'

/** Milliseconds of work before the page gets its turn. While nobody looks, timers only come once a second. */
const SLICE = 14, UNSEEN = 320
export class Reckoning {
  private readonly timer: { id: ReturnType<typeof setTimeout> | undefined } = { id: undefined }
  private fight: Fight | null = null; private told = 0
  constructor(private readonly bout: Bout, private readonly done: (score: Score) => void, /** Seconds of battle so far, a few times a second. */ private readonly tick: (time: number) => void = () => {}) { this.timer.id = setTimeout(this.work) }
  private readonly work = () => {
    const until = performance.now() + (typeof document !== 'undefined' && document.hidden ? UNSEEN : SLICE), fight = this.fight ??= new Fight(this.bout)
    while (!fight.over && performance.now() < until) fight.step()
    if (fight.over) { this.timer.id = undefined; this.fight = null; this.done(scoreOf(fight.report())); return }
    const now = performance.now()
    if (now > this.told + 250) { this.told = now; this.tick(fight.battle.time) }
    this.timer.id = setTimeout(this.work)
  }
  /** Leaves off. Nothing of it counts. */
  cancel() { clearTimeout(this.timer.id); this.timer.id = undefined; this.fight = null }
}
