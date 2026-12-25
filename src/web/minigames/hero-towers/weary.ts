// No duel goes on for ever. A boss who has been on the road for a while runs out of breath: he has none left to shout for more men,
// and his guard drops a little further with every second, so whoever holds out long enough wins in the end. The boss bar says by how
// much.

/** Seconds on the road before he tires, how much harder every blow lands for each second after that, and the most it comes to. */
export const WEARY = { after: 80, step: .02, most: 3 }
/** What it adds to every blow he takes, after so many seconds on the road. */
export const weariness = (age: number) => Math.max(0, Math.min(WEARY.most, (age - WEARY.after) * WEARY.step))
