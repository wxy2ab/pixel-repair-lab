import { Fragment, useEffect, useState, type ReactNode } from 'react'
import type { Level, Locale } from '../shared/types'
import type { ChallengeType } from '../shared/challengeDirectory'
import { challengeTypeLabels } from './challengeModel'
import { tr } from './text'

const pageSize = 50
export function usesChallengeRanges(type?: ChallengeType) {
  return type === 'warehouse-enhanced' || type === 'warehouse-hard'
}
type RangeLevel = Pick<Level, 'id' | 'title'>
type RangeEntry = RangeLevel | { level: RangeLevel }

function levelOf(entry: RangeEntry) {
  return 'level' in entry ? entry.level : entry
}

/** Let players jump to any range in a large collection without mounting every board preview. */
export function ChallengeLevelRange<T extends RangeEntry>({ entries, locale, type, initialLevelId, inList, children }: {
  entries: T[]
  locale: Locale
  type?: ChallengeType
  initialLevelId?: string
  inList?: boolean
  children: (visible: T[], offset: number) => ReactNode
}) {
  const index = initialLevelId && usesChallengeRanges(type) ? entries.findIndex(entry => levelOf(entry).id === initialLevelId) : 0
  const suggestedPage = Math.floor(Math.max(0, index) / pageSize)
  const [page, setPage] = useState(suggestedPage)
  useEffect(() => setPage(suggestedPage), [suggestedPage])
  if (!usesChallengeRanges(type) || entries.length <= pageSize) return children(entries, 0)
  const pages = Math.ceil(entries.length / pageSize)
  const selected = Math.min(page, pages - 1)
  const offset = selected * pageSize
  const Controls = inList ? 'li' : Fragment
  return <>
    <Controls>
      <label className="challenge-level-range">
        {inList && type ? challengeTypeLabels[type][locale] + ' · ' : ''}{tr(locale, '关卡范围', 'Level range')}
        <select value={selected} onChange={event => setPage(Number(event.target.value))}>
          {Array.from({ length: pages }, (_, index) => {
            const start = index * pageSize
            const end = Math.min(start + pageSize, entries.length) - 1
            return <option key={index} value={index}>{levelOf(entries[start]).title[locale]} – {levelOf(entries[end]).title[locale]}</option>
          })}
        </select>
      </label>
    </Controls>
    {children(entries.slice(offset, offset + pageSize), offset)}
  </>
}
