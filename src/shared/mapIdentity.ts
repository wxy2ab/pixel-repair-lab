import { challengeMapIdentity } from './challengeMapIdentity'
import { challengeZoneId } from './coursePrerequisites'
import { gridMapIdentity } from './gridMapIdentity'
import type { Issue, Level } from './types'
import { findSimilarWarehouse, type WarehouseSimilarity } from './warehouseSimilarity'

export function isMapChallenge(level: Level) {
  return level.unit?.id === challengeZoneId && level.stage === 'challenge' &&
    (level.kind === 'grid' || level.kind === 'runner' || level.kind === 'arena' || level.kind === 'tower-defense' || level.kind === 'survival' || level.kind === 'flight' || level.kind === 'pin-rescue')
}

export function mapIdentity(level: Level): string | undefined {
  switch (level.kind) {
    case 'grid': return 'grid:' + gridMapIdentity(level)
    case 'runner':
    case 'pin-rescue':
    case 'arena':
    case 'survival':
    case 'flight':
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

export type MapInspection = {
  duplicateMap?: Pick<Level, 'id' | 'title'>
  similarMap?: WarehouseSimilarity
}

export function inspectMap(level: Level, candidates: readonly Level[], exact: Level | undefined): MapInspection {
  if (exact) return { duplicateMap: { id: exact.id, title: exact.title } }
  const similarMap = findSimilarWarehouse(level, candidates)
  return similarMap ? { similarMap } : {}
}
