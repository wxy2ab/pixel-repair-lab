// Somebody who has never played Star Claw Legion: does what the lesson lights up, one thing a second, and then goes on like a novice.
// The checks and the tuning script play the five lessons with it.
import { Novice } from '../src/web/minigames/star-claw/bands'
import type { Screen } from '../src/web/minigames/star-claw/coach'
import type { Battle } from '../src/web/minigames/star-claw/engine'
import { LESSON_STEPS } from '../src/web/minigames/star-claw/lessons'
import type { Side } from '../src/web/minigames/star-claw/types'

/** Seconds it takes to read a step that asks for nothing. */
const READING = 5
export class Pupil {
  step = 0
  /** When each step was over, in seconds of the battle. */
  readonly passed: number[] = []
  /** Marks nobody could follow, which would leave a player puzzled. */
  readonly lost = new Set<string>()
  private screen: Screen = { menu: false, choice: false, struct: null, site: null, helped: false }
  private choice = ''
  private since = 0
  private readonly later: Novice
  constructor(private readonly battle: Battle, private readonly side: Side, private readonly lesson: number) { this.later = new Novice(battle, side) }
  update() {
    const { battle, side } = this, steps = LESSON_STEPS[this.lesson], tip = steps[this.step], last = this.step === steps.length - 1
    if (last) this.later.update()
    if (battle.ticks % 15 || battle.winner !== null) return
    if (last ? false : tip.done ? tip.done(battle, side, this.screen) : battle.time > this.since + READING) { this.passed.push(battle.time); this.since = battle.time; this.step++; return }
    const mark = tip.mark(battle, side, this.screen)
    if (mark && tip.done) this.press(mark)
  }
  private press(mark: string) {
    const { battle, side, screen } = this, own = battle.sides[side], [what, which] = mark.split(':'), mine = battle.structs.filter(s => s.side === side)
    const open = (find: (s: (typeof mine)[number]) => boolean | undefined) => { this.screen = { ...screen, struct: mine.find(s => find(s)) ?? null, site: null, menu: false } }
    switch (what) {
      case 'build': this.screen = { ...screen, menu: true, struct: null, site: null }; break
      case 'card': this.choice = own.race.builds.find(b => b.role === which)!.id; if (battle.unlocked(side, this.choice)) this.lost.add(mark); this.screen = { ...screen, menu: false, choice: true }; break
      case 'auto': if (!battle.build(side, this.choice)) this.screen = { ...screen, choice: false }; break
      case 'camps': open(s => !!s.def?.troops); break
      case 'halls': open(s => !!s.def?.research); break
      case 'core': open(s => s.kind === 'core'); break
      case 'site': this.screen = { ...screen, struct: null, site: battle.contest.sites[Number(which)] ?? null }; break
      case 'upgrade': battle.upgrade(screen.struct!); break
      case 'research': battle.research(screen.struct!, battle.projects(screen.struct!)[0].id); break
      case 'special': battle.dedicate(screen.struct!, true); break
      case 'send': battle.contest.send(side, screen.site!.index, 50); break
      case 'hunt': battle.contest.hunt(side, screen.site!.index); break
      case 'fortify': battle.contest.fortify(side, screen.site!.index); break
      case 'tactics': battle.cast(side, own.tactics.find(o => o.charge >= 1)?.def.id ?? ''); break
      case 'steward': this.screen = { ...screen, helped: true }; break
      default: this.lost.add(mark)
    }
  }
}
