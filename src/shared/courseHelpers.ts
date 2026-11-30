import type { AlgorithmLevel, ArenaLevel, PersonalAlgorithms } from './advanced'
import type { GridLevel, Level } from './types'

export function standaloneAlgorithm(level: Level): level is AlgorithmLevel {
  return level.kind === 'algorithm' && (level.stage === undefined || level.stage === 'exercise') && !level.helpers?.length
}

export function resolveCourseHelpers(level: AlgorithmLevel | ArenaLevel | GridLevel, catalog: Level[]): PersonalAlgorithms {
  const sources = new Map<string, string | undefined>()
  const requested = new Set(level.helpers ?? [])
  if (!requested.size) return {}
  for (const candidate of catalog) {
    if (!standaloneAlgorithm(candidate) || !requested.has(candidate.functionName)) continue
    const name = candidate.functionName
    sources.set(name, sources.has(name) ? undefined : candidate.solutionCode)
  }
  return Object.fromEntries(sources)
}

export function selectHelpers(names: string[], sources: PersonalAlgorithms = {}): PersonalAlgorithms {
  return Object.fromEntries(names.flatMap(name => {
    const source = Object.hasOwn(sources, name) ? sources[name] : undefined
    return typeof source === 'string' ? [[name, source]] : []
  }))
}
