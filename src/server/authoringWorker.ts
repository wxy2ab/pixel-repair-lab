import { checkGameReference } from './challengeReference'
import type { Level } from '../shared/types'

type Work = {
  level: Extract<Level, { kind: 'grid' | 'arena' | 'runner' | 'tower-defense' }>
  helpers: Level[]
}

process.once('message', (work: Work) => {
  const issues = checkGameReference(work.level, { path: '' }, work.helpers)
  process.send?.(issues, () => process.disconnect())
})
