// Nobody dies for a lost battle. Once the last boss of a level has fallen and no more men are on their way, whoever is left loses heart,
// turns round and runs. So no battle drags on for minutes because two footmen hold the last shaman in a corner that no tower reaches.
// On most levels the boss is the last to fall anyway, and nothing changes there.

/** Seconds they run before they are out of sight between the trees, metres a second at least, and how much faster than they came. */
export const ROUT = { secs: 4.5, pace: 2.6, haste: 1.7 }
/** Those who run together do not vanish all at once. */
export const outOfSight = (id: number) => ROUT.secs + (id % 7) * .18
export const fleeing = (speed: number) => Math.max(ROUT.pace, speed * ROUT.haste)
