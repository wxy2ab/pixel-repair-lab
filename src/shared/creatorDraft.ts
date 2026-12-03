import { challengeZoneId } from './coursePrerequisites'
import type { ChallengeDifficulty, Issue, Level } from './types'
import { parseLevel } from './validate'

export const playableRules = {
  warehouse: 'Use kind grid with warehouse.boxes, warehouse.targets and the parkBoxes objective. For color matching, set color to red or blue on corresponding boxes and targets, with equal counts per color. Uncolored crates match uncolored targets. Update solutionCards to park every crate on a matching bay using available cards.',
  runner: 'Keep the demonstrated track orientation and sensor API. solutionCode must finish every track with zero hits.',
  'tower-defense': 'Keep the demonstrated defense API. solutionCode must defend the core through every wave without a rejected order.',
  arena: 'Work within the supplied robot arena rules. solutionCode must win on the main map and every variant.',
}
type CreatorKind = keyof typeof playableRules
export type Game = Extract<Level, { kind: 'grid' | 'arena' | 'runner' | 'tower-defense' }>
export type Draft = { level?: Game; issues: Issue[] }

export function creatorKind(value: unknown): value is CreatorKind {
  return typeof value === 'string' && Object.hasOwn(playableRules, value)
}

export function parseDraft(input: unknown, kind?: CreatorKind, difficulty?: ChallengeDifficulty): Draft {
  const { level, issues } = parseLevel(JSON.stringify(input) ?? '')
  if (!level) return { issues }
  if (level.kind !== 'grid' && level.kind !== 'runner' && level.kind !== 'arena' && level.kind !== 'tower-defense') {
    return { issues: [{ path: '/kind', code: 'kind', message: 'Choose a supported challenge type.' }] }
  }
  const actual = level.kind === 'grid' && level.warehouse ? 'warehouse' : level.kind
  if (!creatorKind(actual) || (kind && actual !== kind)) issues.push({ path: '/kind', code: 'kind', message: 'Use the selected challenge type.' })
  if (level.kind === 'grid' && level.warehouse) {
    for (const [index, scenario] of [level, ...(level.variants ?? [])].entries()) {
      if ((scenario.objectives ?? level.objectives).some(objective => objective.type === 'parkBoxes')) continue
      issues.push({ path: (index ? '/variants/' + (index - 1) : '') + '/objectives', code: 'warehouse-goal',
        message: 'This warehouse needs a goal to park all the crates.', messageZh: '请把所有箱子推到货位设成这张仓库地图的目标。' })
    }
  }
  if (level.unit?.id !== challengeZoneId || level.stage !== 'challenge') {
    issues.push({ path: '/unit', code: 'challenge-zone', message: 'Use a challenge-stage level in the Challenge Arena unit.' })
  }
  if (!level.difficulty || (difficulty && level.difficulty !== difficulty)) {
    issues.push({ path: '/difficulty', code: 'difficulty', message: 'Use the selected challenge difficulty.' })
  }
  return issues.length ? { issues } : { level, issues }
}
