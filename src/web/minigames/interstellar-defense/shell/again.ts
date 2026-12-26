// Which battle comes next when the player wants the same one once more.
import type { Duties } from '../commander'
import { LESSONS } from '../levels'
import { newSession, planOfEndless, planOfFree, type Plan } from '../plan'
import { readSave } from '../save'
import { open, planOf } from '../tasks'

export const duties = () => readSave().duties
/** In a lesson the player does everything, whatever the aide has done before: nobody learns by watching. */
const HANDS_ON: Duties = { base: false, sites: false, tactics: false, crews: false }
/** The plan of a task as things stand now: whoever is not let in yet may try it out all the same, and it does not count. */
export const tried = (n: number): Plan => planOf(n, newSession(), n > LESSONS ? duties() : HANDS_ON, !open(readSave().levels, n))
/** The plan of a rematch: the same rules and other dice. */
export function againOf(plan: Plan): Plan {
  if (plan.task && plan.purpose === 'task') return tried(plan.task)
  if (plan.free && plan.purpose === 'free') return planOfFree(plan.free, newSession(), duties())
  // A watch of the rota is the same every time; that is what makes it one.
  if (plan.endless) { const { seed: _seed, ...rules } = plan.endless; return planOfEndless(rules.shift ? plan.endless : rules, newSession(), duties()) }
  return plan
}
