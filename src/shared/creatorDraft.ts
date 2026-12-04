import { challengeZoneId } from './coursePrerequisites'
import type { ChallengeDifficulty, Issue, Level } from './types'
import { parseLevel } from './validate'

export const playableRules = {
  warehouse: [
    'Use kind grid with warehouse.boxes, warehouse.targets and the parkBoxes objective.',
    'Provide one matching target for each cargo crate. Plain cargo has no color. Colored cargo and its target use the same color (red or blue).',
    'For a pushable grey question-mark crate that can be moved out of the way, add {"x":2,"y":3,"type":"blocker"} to warehouse.boxes at the intended coordinates. Omit color. Targets have no type.',
    'A blocker takes one push like cargo and can stand on any floor or bay. It fills no delivery target, needs no target of its own, and may stay anywhere at the finish.',
    'Use the available movement cards in solutionCards to clear the way and park all cargo. Only one crate can be pushed per step.',
  ].join(' '),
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
        message: 'Set the goal to park all cargo crates.', messageZh: '请把「所有货箱归位」设为这张地图的目标。' })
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
