// The honours as the pages around the battles need them.
import { readyOf } from '../honours/laurels'
import { readLaurels } from '../honours/shelf'
import { readSave } from '../save'

/** Rewards that wait to be collected. */
export const unclaimed = (): number => readyOf(readLaurels(), readSave().levels).length
