// How far the player has come, and what to do next.
import { getLevel, LESSONS, LEVEL_COUNT, TALES } from '../levels'
import { readSave } from '../save'
import { current, records, tale, type Save } from '../store'
import { FINALE, lit, nextOf, open, storyOf, tally, TASK_COUNT, taskOf, TASKS, type Won } from '../tasks'
import type { BattleView } from '../scene/view'
import type { RaceId } from '../types'

export interface Progress { won: Won; lamps: ReadonlySet<RaceId>; stars: number; done: number; finished: boolean }
export function progress(): Progress {
  const won = readSave().levels, { all, won: done } = tally(won)
  return { won, stars: all, done, lamps: new Set(TALES.map(o => o.race).filter(race => lit(won, race))), finished: !!won[TASK_COUNT] }
}
/** The next task: whoever is in the middle of a story stays in it, everybody else takes the first one that is open. Null when every star has been earned. */
export function suggested(won: Won): number | null {
  const { last } = tale.read(), task = last ? taskOf(last) : null
  if (task && task.kind !== 'lesson' && task.kind !== 'finale') { const rest = storyOf(task.race).filter(n => !won[n]); if (rest.length) return rest.find(n => n > last) ?? rest[0] }
  return nextOf(won)
}
/** The great gate in the sky shows how far the player has come: whose lamps burn, and whether it stands open. */
export function gateOf(view: Pick<BattleView, 'lamps' | 'finished'>) { const { lamps, finished } = progress(); view.lamps = lamps; view.finished = finished }
export type Main = { k: 'resume'; save: Save } | { k: 'first' } | { k: 'on' | 'polish'; n: number } | { k: 'endless' }
/** What the great button on the front page does. */
export function mainOf(saves: readonly Save[] | null): Main {
  // A battle from another version of the game cannot go on; the page of the saves says so.
  const { won, finished } = progress(), save = saves?.find(o => o.slot === 'auto' && current(o))
  if (save) return { k: 'resume', save }
  const next = suggested(won)
  if (next === null) return { k: 'endless' }
  if (!Object.keys(won).length) return { k: 'first' }
  return { k: finished || won[next] ? 'polish' : 'on', n: next }
}
export const watched = () => Object.values(records.read().watches).reduce((best, o) => Math.max(best, o.wave), 0)
export { FINALE, getLevel, LESSONS, LEVEL_COUNT, open, TASKS }
