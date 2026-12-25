// How hard every level of Hero Towers should be. The planner of hero-towers-planner.ts comes to a level with what a player has by
// then. The number says how many times the health of all its enemies he could still hold. It shrinks slowly from the first level
// to the last and never grows again: an early level forgives a lot, a late one asks for a plan.
const HEADROOM: readonly (readonly [level: number, headroom: number])[] = [[1, 2.6], [10, 2.2], [20, 1.85], [28, 1.7], [40, 1.58], [56, 1.48], [80, 1.38]]

/** On the first twenty levels somebody who does not plan at all should get through as well, with room for a few mistakes. The autopilot
 * stands in for him, and where he would have less than this, a level stays easier than the line above asks for. */
export const EVERYBODY = 1.4

/** What a level of normal should leave. The other difficulties follow from its waves. */
export function headroomFor(n: number): number {
  const i = Math.max(1, HEADROOM.findIndex(p => p[0] >= n)), [[a, u], [b, v]] = [HEADROOM[i - 1], HEADROOM[i]]
  return u + (v - u) * (n - a) / (b - a)
}

/** The levels a range such as 1-20,33 names. */
export const levelsIn = (range: string): number[] => range.split(',').flatMap(part => {
  const [from, to = from] = part.split('-').map(Number)
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
})
