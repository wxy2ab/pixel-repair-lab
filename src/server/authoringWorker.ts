import { checkGameReference } from './challengeReference'
import type { ChallengeDifficulty, GridLevel, Level } from '../shared/types'
import { prepareEnhancedDraft } from '../shared/prepareEnhancedDraft'

type Work = {
  level: Extract<Level, { kind: 'grid' | 'arena' | 'runner' | 'tower-defense' }>
  helpers: Level[]
} | { proposal: unknown; base: GridLevel; difficulty: ChallengeDifficulty }

process.once('message', (work: Work) => {
  const result = 'proposal' in work ? prepareEnhancedDraft(work.proposal, work.base, work.difficulty)
    : checkGameReference(work.level, { path: '' }, work.helpers)
  process.send?.(result, () => process.disconnect())
})
