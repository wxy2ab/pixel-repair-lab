import type { Catalog, ChallengeDifficulty, Level } from './types'
import { challengeZoneId } from './coursePrerequisites'

export const challengeTypes = ['grid', 'warehouse', 'warehouse-enhanced', 'warehouse-hard', 'arena', 'runner', 'tower-defense', 'survival', 'flight', 'plane-fight-arcade', 'pin-rescue', 'algorithm', 'design-patterns', 'systems', 'data', 'vision', 'artificial-intelligence', 'ai', 'other'] as const
export type ChallengeType = typeof challengeTypes[number]
export const challengeDifficulties = ['starter', 'intermediate', 'advanced', 'expert'] as const satisfies readonly ChallengeDifficulty[]

export function challengeType(level: Level): ChallengeType {
  switch (level.kind) {
    case 'grid':
      if (level.warehouse?.collection === 'enhanced') return 'warehouse-enhanced'
      if (level.warehouse?.collection === 'boxoban-hard') return 'warehouse-hard'
      return level.warehouse ? 'warehouse' : 'grid'
    case 'flight': return level.flight.variant ?? 'flight'
    case 'arena':
    case 'pin-rescue':
    case 'runner':
    case 'tower-defense':
    case 'survival':
    case 'data':
    case 'vision':
    case 'ai': return level.kind
    case 'circuit':
    case 'arduino':
    case 'embedded':
    case 'breadboard':
    case 'machine': return 'systems'
    case 'algorithm': return level.challengeCategory ?? 'algorithm'
    case 'model': return 'artificial-intelligence'
    case 'lab': return level.recipe === 'opencv' || level.recipe === 'yolox' ? 'vision' : 'data'
    default: return 'other'
  }
}

export type ChallengeListing = Pick<Level, 'id' | 'title' | 'order'> & { type: ChallengeType; difficulty: ChallengeDifficulty }
export type HomeCatalog = Catalog & { challengeCount: number; challengeIndex: ChallengeListing[]; version?: string }

export function challengeDirectory(levels: readonly Level[]): ChallengeListing[] {
  return levels.filter(level => level.unit?.id === challengeZoneId).map(level => ({
    id: level.id, title: level.title, order: level.order, type: challengeType(level), difficulty: level.difficulty ?? 'intermediate',
  }))
}
