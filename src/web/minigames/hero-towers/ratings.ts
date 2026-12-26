// What the player has won in the campaign, kept in the browser: the best rating of every level, the hardest difficulty it
// was cleared on, and since the map shows it, the best rating on each difficulty.
import { DIFFICULTY_ORDER, LEVEL_COUNT } from './levels'
import { mine } from './realm'
import type { Difficulty } from './types'

const prefix = 'pixel-repair-lab:minigames:hero-towers:'
const starsKey = prefix + 'stars', clearedKey = prefix + 'cleared', medalsKey = prefix + 'medals', difficultyKey = prefix + 'difficulty'
const unsaved = new Map<string, unknown>()

function read<V>(name: string, valid: (v: V) => boolean): Record<string, V> {
  const key = mine(name)
  const pending = unsaved.get(key) as Record<string, V> | undefined
  if (pending) return { ...pending }
  try {
    const all = JSON.parse(localStorage.getItem(key) ?? '{}')
    return Object.fromEntries(Object.entries<V>(all).filter(([id, v]) => Number.isInteger(Number(id))
      && Number(id) >= 1 && Number(id) <= LEVEL_COUNT && valid(v)))
  } catch { return {} }
}
function write(name: string, all: Record<string, unknown>) {
  const key = mine(name)
  try {
    localStorage.setItem(key, JSON.stringify(all))
    unsaved.delete(key)
  } catch { unsaved.set(key, all) }
}
const upTo = (max: number, min = 0) => (n: number) => Number.isInteger(n) && n >= min && n <= max

/** The best rating of each level on any difficulty. The workshop counts these. */
export const readStars = () => read<number>(starsKey, upTo(3))
/** The hardest difficulty each level was won on, as an index into DIFFICULTY_ORDER. */
export const readCleared = () => read<number>(clearedKey, upTo(DIFFICULTY_ORDER.length - 1))

/** Best rating on easy, normal, hard and expert, with -1 where the level was never cleared. */
export type Medal = number[]
/** Saves from before the map told difficulties apart only know the best rating and the hardest clear. Those stars count for
 * the hardest clear. */
export function readMedals(): Record<string, Medal> {
  const all = read<Medal>(medalsKey, m => Array.isArray(m) && m.length === DIFFICULTY_ORDER.length && m.every(upTo(3, -1)))
  const stars = readStars()
  for (const [n, rank] of Object.entries(readCleared())) {
    const medal = all[n] ? [...all[n]] : DIFFICULTY_ORDER.map(() => -1)
    if (medal[rank] < 0) medal[rank] = stars[n] ?? 0
    all[n] = medal
  }
  return all
}

/** Enters a won battle. Nothing gets worse by winning again with fewer stars or on an easier difficulty. */
export function saveClear(level: number, difficulty: Difficulty, stars: number) {
  const rank = DIFFICULTY_ORDER.indexOf(difficulty)
  // Read first: what an old save holds must be told apart from this victory.
  const medals = readMedals(), medal = medals[level] ?? DIFFICULTY_ORDER.map(() => -1)
  if (stars > medal[rank]) write(medalsKey, { ...medals, [level]: medal.map((n, i) => (i === rank ? stars : n)) })
  const best = readStars()
  if (stars > (best[level] ?? 0)) write(starsKey, { ...best, [level]: stars })
  const cleared = readCleared()
  if (rank > (cleared[level] ?? -1)) write(clearedKey, { ...cleared, [level]: rank })
}

/** The three stars of a level, each in the colours of the hardest difficulty that earned at least that many. */
export const showcase = (medal: Medal | undefined): (Difficulty | null)[] => [1, 2, 3].map(count =>
  DIFFICULTY_ORDER.findLast((_, i) => (medal?.[i] ?? -1) >= count) ?? null)
/** The hardest difficulty a level was cleared on. */
export const hardest = (medal: Medal | undefined): Difficulty | null => DIFFICULTY_ORDER.findLast((_, i) => (medal?.[i] ?? -1) >= 0) ?? null

export function readDifficulty(): Difficulty {
  try {
    const value = localStorage.getItem(mine(difficultyKey)) as Difficulty | null
    return value && DIFFICULTY_ORDER.includes(value) ? value : 'normal'
  } catch { return 'normal' }
}
export function saveDifficulty(difficulty: Difficulty) {
  try { localStorage.setItem(mine(difficultyKey), difficulty) } catch { /* It still holds for this visit. */ }
}
