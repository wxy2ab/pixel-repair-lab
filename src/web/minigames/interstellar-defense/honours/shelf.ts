// The laurels of this player as they are kept on this device, beside the stars and the counts, and as they travel with a parcel.
import { readSave } from '../save'
import type { Session } from '../session'
import { joinsAs, part } from '../store'
import type { Won } from '../tasks'
import { blankLaurels, credit, merge, settle, soundLaurels, type Laurels } from './laurels'

export const laurels = part<Laurels>('laurels', blankLaurels, soundLaurels)
joinsAs(laurels, merge)

/** What has been earned so far. Whatever the stars prove and nobody has written down yet, from an old save or a parcel, is entered as an early record. */
export function readLaurels(): Laurels {
  const now = laurels.read(), next = credit(now, readSave().levels)
  return next === now ? now : laurels.write(next)
}
/** Changes them for good: `change(old => claim(old, won, id))`, or `wear`, or `takeOff`. */
export const changeLaurels = (work: (old: Laurels) => Laurels): Laurels => { const now = readLaurels(), next = work(now); return next === now ? now : laurels.write(next) }
/** Settles a battle that has just been decided, after its stars have been written down. `before` are the stars from before it. Returns the ids of what it has completed. */
export function honour(session: Session, before: Won, at = Date.now()): string[] {
  const now = laurels.read(), { laurels: next, fresh } = settle(credit(now, before), session, readSave().levels, at)
  laurels.write(next)
  return fresh
}
