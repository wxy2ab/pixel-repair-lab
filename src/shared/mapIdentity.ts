import { challengeMapIdentity } from './challengeMapIdentity'
import { challengeZoneId } from './coursePrerequisites'
import { gridMapIdentity } from './gridMapIdentity'
import type { Issue, Level } from './types'

export function isMapChallenge(level: Level) {
  return level.unit?.id === challengeZoneId && level.stage === 'challenge' &&
    (level.kind === 'grid' || level.kind === 'runner' || level.kind === 'arena' || level.kind === 'tower-defense')
}

export function mapIdentity(level: Level): string | undefined {
  switch (level.kind) {
    case 'grid': return 'grid:' + gridMapIdentity(level)
    case 'runner':
    case 'arena':
    case 'tower-defense': return level.kind + ':' + challengeMapIdentity(level)
  }
}

export function findDuplicateMap(candidate: Level, levels: readonly Level[]): Level | undefined {
  const key = mapIdentity(candidate)
  if (key === undefined) return
  return levels.find(other => other.kind === candidate.kind && mapIdentity(other) === key)
}

export function duplicateMapIssue(other: Level, path: string): Issue {
  return { path, code: 'duplicate-map',
    message: `This playable map and its rules match “${other.title.en}” (${other.id}).`,
    messageZh: `地图布局和玩法规则与《${other.title.zh}》（${other.id}）相同。` }
}

export function duplicateMapInfo(match?: Level) {
  return match ? { duplicateMap: { id: match.id, title: match.title } } : {}
}
