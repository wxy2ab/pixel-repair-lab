import type { Locale } from '../../shared/types'

interface StageSection { from: number; to: number; name: Record<Locale, string> }
const difficulty = [['简单', 'Easy', 5], ['中等', 'Medium', 5], ['困难', 'Hard', 5], ['超难', 'Expert', 10]] as const
function dragonClaw(): StageSection[] {
  const sections: StageSection[] = [{ from: 1, to: 5, name: { zh: '教学', en: 'Lessons' } }]
  let from = 6
  for (const [zh, en] of [['蓝方攻城', 'Blue attack'], ['红方守城', 'Red defence']]) for (const [level, english, size] of difficulty) {
    sections.push({ from, to: from + size - 1, name: { zh: zh + ' · ' + level, en: en + ' · ' + english } })
    from += size
  }
  return sections
}
/** Headings in the level picker, by scenario number. Games without an entry show one plain grid. */
export const stageSections: Readonly<Record<string, readonly StageSection[]>> = { 'dragon-claw': dragonClaw() }
