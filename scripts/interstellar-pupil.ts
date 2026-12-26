// Somebody who has never played Interstellar Defense: does what the lesson lights up, one thing every half second, and then
// goes on like a novice. The checks and the tuning script play the five lessons with it.
import { Novice } from '../src/web/minigames/interstellar-defense/bands'
import type { Screen } from '../src/web/minigames/interstellar-defense/coach'
import type { Battle } from '../src/web/minigames/interstellar-defense/engine'
import { LESSON_STEPS } from '../src/web/minigames/interstellar-defense/lessons'
import { advise, firstCrew } from '../src/web/minigames/interstellar-defense/radar'
import type { Role, Side } from '../src/web/minigames/interstellar-defense/types'

/** Seconds it takes to read a step that asks for nothing. */
const READING = 5
export class Pupil {
  step = 0
  /** When each step was over, in seconds of the battle. */
  readonly passed: number[] = []
  /** Marks nobody could follow, which would leave a player puzzled. */
  readonly lost = new Set<string>()
  private screen: Screen = { menu: false, choice: null, struct: null, site: null, intel: false, helped: false }
  private since = 0
  private readonly later: Novice
  /** `idle` does nothing more once the lesson is over. */
  constructor(private readonly battle: Battle, private readonly side: Side, private readonly lesson: number, private readonly idle = false) { this.later = new Novice(battle, side, { heeds: lesson > 1 ? 2 : 0 }) }
  update() {
    const { battle, side } = this, steps = LESSON_STEPS[this.lesson], tip = steps[this.step], last = this.step === steps.length - 1
    if (last && !this.idle) this.later.update()
    if (battle.ticks % 15 || battle.winner !== null) return
    if (last ? false : tip.done ? tip.done(battle, side, this.screen) : battle.time > this.since + READING) { this.passed.push(battle.time); this.since = battle.time; this.step++; return }
    const mark = tip.mark(battle, side, this.screen)
    if (mark && tip.done) this.press(mark)
  }
  private press(mark: string) {
    const { battle, side, screen } = this, own = battle.sides[side], [what, which] = mark.split(':'), mine = battle.structs.filter(s => s.side === side), clear = { menu: false, struct: null, site: null, intel: false }
    const open = (find: (s: (typeof mine)[number]) => boolean | undefined) => { this.screen = { ...screen, ...clear, struct: mine.find(s => find(s)) ?? null } }, def = (role: string) => own.race.builds.find(b => b.role === role)!
    switch (what) {
      case 'build': this.screen = { ...screen, ...clear, menu: true }; break
      case 'card': if (battle.unlocked(side, def(which).id)) this.lost.add(mark); this.screen = { ...screen, choice: which as Role }; break
      case 'auto': battle.build(side, def(screen.choice!).id, undefined, undefined, firstCrew(battle, side, def(screen.choice!))); break
      case 'camps': open(s => !!s.def?.crews); break
      case 'halls': open(s => !!s.def?.research); break
      case 'core': open(s => s.kind === 'core'); break
      case 'site': this.screen = { ...screen, ...clear, site: battle.contest.sites[Number(which)] ?? null }; break
      case 'radar': this.screen = { ...screen, ...clear, intel: true }; break
      case 'answers': { const { report } = own, [first] = report ? advise(battle, side, report.mix) : [], camp = first && battle.structById(first.struct); if (first) { if (first.k === 'crew') { if (camp) battle.retool(camp, first.crew) } else battle.build(side, first.def.id, undefined, undefined, Math.max(0, first.crew)) } break }
      case 'upgrade': battle.upgrade(screen.struct!); break
      case 'drills': case 'research': { const [project] = battle.projects(screen.struct!); if (project) battle.research(screen.struct!, project.id); else this.lost.add(mark); break }
      case 'special': battle.dedicate(screen.struct!, true); break
      case 'send': battle.contest.send(side, screen.site!.index, 50); break
      case 'fortify': battle.contest.fortify(side, screen.site!.index); break
      case 'tactics': battle.cast(side, own.tactics.find(o => o.charge >= 1)?.def.id ?? ''); break
      case 'steward': this.screen = { ...screen, helped: !screen.helped }; break
      default: this.lost.add(mark)
    }
  }
}
