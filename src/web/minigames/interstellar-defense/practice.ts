// A battle that somebody else has led so far, handed over in the very step it is in. What becomes of it counts for nothing, and the
// battle it was taken from does not notice.
import type { Duties } from './commander'
import type { Plan } from './plan'
import { ticket, type Session } from './session'
import { capture, restore, type Snapshot } from './snapshot'

/** A plan nobody can win anything with. A task stays a task, because its people go on talking; it is only tried out. */
export const practicePlan = (plan: Plan): Plan => ({ ...plan, purpose: plan.task && plan.purpose === 'task' ? 'task' : 'drill', trial: true })
/** The point the practice begins at. Any number of games can be begun from it. */
export function handOver(from: Session | Snapshot, duties?: Duties): () => Session {
  const shot = 'parts' in from ? from : capture(from), plan = practicePlan(shot.plan)
  return () => { const session = restore(shot, plan, ticket()); if (duties) session.give({ k: 'duty', duties: { ...duties } }); session.helped = session.aided; return session }
}
