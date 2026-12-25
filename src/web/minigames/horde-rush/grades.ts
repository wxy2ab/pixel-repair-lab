// The three difficulties each level can be played on, and the stars won on each of them.
// It knows nothing else of the game, because the list of levels shows the stars before the game itself is loaded.
import type { Text } from './types'

export type Grade = 0 | 1 | 2
const T = (zh: string, en: string): Text => ({ zh, en })
/**
 * `calm` is what to say about a level that has no raids, as the lessons. `mark` is what sets the records of a difficulty apart.
 * Those of the first have none: every star won before there was a choice counts there.
 */
export const GRADES: readonly { name: Text; about: Text; calm?: Text; mark: string }[] = [
  { name: T('普通', 'Normal'), about: T('通关得黄色星星。', 'Wins yellow stars.'), mark: '' },
  { name: T('难', 'Hard'), about: T('敌军更多，奇袭来得更勤。通关得彩色星星。', 'More runners and more raids. Wins coloured stars.'),
    calm: T('敌军更强。通关得彩色星星。', 'A stronger horde. Wins coloured stars.'), mark: ':hard' },
  { name: T('超难', 'Extreme'), about: T('敌军倾巢而出，奇袭一波接一波。通关得镶金彩星。', 'The whole horde comes, and one raid follows another. Wins coloured stars set in gold.'),
    calm: T('敌军倾巢而出。通关得镶金彩星。', 'The whole horde comes. Wins coloured stars set in gold.'), mark: ':extreme' },
]
export const asGrade = (n: unknown): Grade => (n === 1 || n === 2 ? n : 0)

/** The best stars on each of the three. */
export type Marks = readonly [number, number, number]
/** The marks of a level among records that are kept by its number and, for the harder two, the mark of the difficulty. */
export const marksOf = (records: { readonly [place: string]: { stars: number } | undefined }, level: number): Marks => {
  const [a, b, c] = GRADES.map(g => records[level + g.mark]?.stars ?? 0)
  return [a, b, c]
}
/** What each of a level's three stars looks like: it takes after the hardest difficulty that won at least as many. Nobody has won those with -1. */
export const looks = (marks: Marks): (Grade | -1)[] => [1, 2, 3].map(n => ([2, 1, 0] as const).find(g => marks[g] >= n) ?? -1)
