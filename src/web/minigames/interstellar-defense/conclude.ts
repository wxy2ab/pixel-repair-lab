// What a battle leaves behind once it is decided: stars, best times, honours, whom one has met, and its tape. All of it is written down
// in the very step in which the battle ends, whatever the screen is doing, and only once for every battle.
import { UNITS } from './content'
import { honour } from './honours/shelf'
import { standard } from './plan'
import { shiftOf, stamped, stampKey, type Shift } from './rota'
import { readSave, record, recordLevel, tellGallery, type LevelRecord } from './save'
import type { End, Session } from './session'
import { autoOf, dropBattle, keepTape, records, type Records, type Reel, type Tally } from './store'
import type { Recorder } from './tape'
import { FINALE, lit, open, TASK_COUNT } from './tasks'
import type { RaceId } from './types'

export interface Outcome {
  end: End
  /** Nothing was written down: it was only tried out, practised or looked at, or the chest was opened in a battle where that matters. */
  counted: boolean
  /** The best of this task before, or the time to beat of a free battle. */
  before?: LevelRecord
  quickest?: number
  /** Stars this battle has added to all the others. */
  gained: number
  /** Whose lamp has been lit by this battle, and which task it has opened. */
  lamp: RaceId | null
  opened: number | null
  /** Whether the whole story has come to its end with this battle. */
  finished: boolean
  /** Waves held to the end, and the best watch before, for a battle at the gate without an end. */
  held?: number; longest?: number
  /** The watch of the night rota that this battle was: whether its goal has been reached, whether that has brought the stamp, and how many its round has by now. */
  shift?: { on: Shift; done: boolean; fresh: boolean; stamps: number }
  /** Achievements that this battle has completed, by their ids. */
  honours: string[]
  reel: Promise<Reel | null>
}
const more = (tally: Tally, won: boolean): Tally => ({ fought: tally.fought + 1, won: tally.won + Number(won) })

/** Settles a battle that has been decided. A battle that is settled a second time, because it was loaded again, may still bring better stars, but counts for nothing else. */
export function conclude(session: Session, recorder: Recorder, at = Date.now()): Outcome {
  const { plan, battle, id, counts, chest } = session, { task } = plan, end = session.end()!, slot = autoOf(plan)
  const out: Outcome = { end, counted: counts && !(chest && !task), gained: 0, lamp: null, opened: null, finished: false, honours: [], reel: keepTape(recorder.tape(at), session) }
  if (slot) void dropBattle(slot, id)
  if (!counts) return out
  const book = records.read(), again = book.settled.includes(id), change: Partial<Records> = {}, won = readSave().levels
  if (task) {
    if (end.won) {
      out.before = recordLevel(task, end.stars, end.seconds, chest)
      tellGallery()
      out.gained = Math.max(0, end.stars - (out.before?.stars ?? 0))
      const now = readSave().levels, { race } = battle.sides[0]
      if (!out.before) {
        if (lit(now, race.id) && !lit(won, race.id)) out.lamp = race.id
        if (task >= FINALE && task < TASK_COUNT) out.opened = task + 1; else if (open(now, FINALE) && !open(won, FINALE)) out.opened = FINALE
        out.finished = task === TASK_COUNT
      }
    } else out.before = won[task]
  } else if (plan.free) {
    if (end.won && standard(plan.free) && !chest) out.quickest = record(plan.free.band, end.seconds)
  } else if (plan.endless) {
    const { race, band, map } = plan.endless, key = race + '|' + band, held = (session.mission as { held?: number } | null)?.held ?? 0, best = book.watches[key]
    out.held = held; out.longest = best?.wave ?? 0
    if (!chest && (held > out.longest || held && held === best?.wave && end.seconds < best.seconds)) change.watches = { ...book.watches, [key]: { wave: held, seconds: end.seconds, at, map } }
    const on = shiftOf(plan.endless)
    if (on) { const name = stampKey(on), done = held >= on.goal && !chest, fresh = done && !book.rota[name], rota = fresh ? { ...book.rota, [name]: at } : book.rota; if (fresh) change.rota = rota; out.shift = { on, done, fresh, stamps: stamped(rota, on.round).length } }
  }
  if (!again) {
    if (task) change.task = more(book.task, end.won); else if (plan.free) { const kind = standard(plan.free) && !chest ? 'free' : 'custom'; change[kind] = more(book[kind], end.won) } else change.endless = book.endless + 1
    change.settled = [...book.settled, id]
  }
  const met = new Set(book.met)
  for (const list of battle.ledger) UNITS.forEach((unit, k) => { if (list[k * 3]) met.add(unit.id) })
  if (met.size > book.met.length) change.met = [...met]
  records.write(change)
  out.honours = honour(session, won, at)
  return out
}
export const isPractice = ({ plan: { purpose, trial } }: Session) => !!trial || purpose === 'drill'
