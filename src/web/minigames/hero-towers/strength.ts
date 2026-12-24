import type { Difficulty, EnemyDef } from './types'

// The first tables in levels.ts were measured with a hero who had never fought and an empty workshop. By the middle of
// the campaign nobody plays like that, and the levels grew easier as they went on. New battles add this on top.

/** Health of each level's enemies on normal against those first tables. scripts/tune-hero-towers.mjs measures how much a
 * player who came all the way can still hold, and leaves a margin that shrinks from level to level.
 * Saved battles rebuild their waves from this table and the two below it. Once they have been released, new numbers need
 * tables and a rule of their own in LevelDef, as `paced` has. */
export const VIGOR: number[] = [
  1, 1, 1, 1, 1.12, 1.24, 1.36, 1.48, 1.6, 1.72, 1.84, 1.96, 2.08, 2.2, 2.32, 2.44, 2.56, 2.25, 2.8, 2.92,
  3.04, 3.16, 3.28, 3.4, 3.52, 3.64, 3.76, 3.88, 4, 4.12, 4.24, 4.36, 3.66, 3.24, 3.6, 4.81, 3.51, 3.5, 3.72, 4.81,
  3.57, 4.24, 4.9, 3.8, 3.65, 4.14, 6.16, 6.28, 5.1, 6.52, 6.64, 3.9, 5.54, 5.37, 2.05, 6.17, 4.07, 4.19, 6.5, 3.99,
  7.84, 6.61, 4.7, 4.59, 5.8, 3.9, 4.13, 4.95, 3.75, 5.19, 3.51, 5.69, 8.01, 6.87, 2.56, 7.25, 4.88, 4.95, 6.09, 4.6,
]

const LAST = VIGOR.length

/** The other difficulties send the waves of normal: how many enemies march in for every one there ... */
export const HEADCOUNT: Record<Difficulty, number> = { easy: .8, normal: 1, hard: 1.1, expert: 1.2 }
/** ... and how much health each of them has for every point there, by level: [level, factor], straight lines between.
 * Early in the campaign normal leaves a practised player a lot of room, and the harder settings take it. The last levels
 * are close to what can be held at all, so there fewer lives, stronger blows and more bosses make the difference. */
const TOUGHNESS: Record<Difficulty, [level: number, factor: number][]> = {
  easy: [[1, .8], [LAST, .8]],
  normal: [[1, 1], [LAST, 1]],
  hard: [[1, 1.2], [4, 1.5], [9, 2.1], [14, 1.8], [20, 1.3], [30, 1.12], [LAST, 1.03]],
  expert: [[1, 1.4], [4, 2], [9, 2.7], [14, 2.25], [20, 1.4], [30, 1.16], [LAST, 1.05]],
}
export function toughness(n: number, difficulty: Difficulty) {
  const points = TOUGHNESS[difficulty], i = Math.max(1, points.findIndex(p => p[0] >= n))
  const [[a, u], [b, v]] = [points[i - 1], points[i]]
  return u + (v - u) * (n - a) / (b - a)
}
/** What VIGOR adds. Easy keeps half of it. */
export const vigorOf = (n: number, difficulty: Difficulty) => 1 + ((VIGOR[n - 1] ?? 1) - 1) * (difficulty === 'easy' ? .5 : 1)

/** The first waves meet bare ground and the last ones a finished defence, so extra health arrives step by step: a third
 * of it at the start, all of it and a little more at the end. */
export const climb = (vigor: number, wave: number, count: number) =>
  1 + (vigor - 1) * (.3 + .9 * (wave - 1) / Math.max(1, count - 1))

/** What a single enemy takes of its wave's extra health. Soldiers and walls cannot hold a flyer or a wraith, so health
 * counts double for them and they take less of it. A boss already stands for a minute or two against a grown hero and
 * more health would only draw that fight out, so bosses get the square root of it and the final one less still. */
export const PART = { troops: 1, loose: .7, boss: .5, final: .2 }
export const vigorFor = (def: Pick<EnemyDef, 'boss' | 'flying' | 'ethereal'>, vigor: number) =>
  vigor === 1 ? 1 : vigor ** (def.boss === 3 ? PART.final : def.boss ? PART.boss : def.flying || def.ethereal ? PART.loose : PART.troops)
